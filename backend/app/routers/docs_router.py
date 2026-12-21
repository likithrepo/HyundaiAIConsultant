"""Document management routes for Hyundai PDF brochures."""

from __future__ import annotations

import logging
import re
import uuid
from email.parser import BytesParser
from email.policy import default as email_default_policy
from pathlib import Path
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from fastapi.responses import FileResponse

from ..auth import get_current_user
from ..config import settings
from ..database import db_session, log_audit, utc_now_iso
from ..models import DocumentChunkResponse, DocumentDetailResponse, DocumentSummary, DocumentUpdateRequest
from ..pdf_processor import (
    compute_sha256,
    detect_model_year,
    detect_vehicle_model,
    extract_and_chunk_pdf,
    normalize_model_name,
)
from ..rag_engine import index_document_chunks, remove_document_index

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Documents"])


def _safe_filename(name: str) -> str:
    base = Path(name or "brochure.pdf").name
    cleaned = re.sub(r"[^A-Za-z0-9._\- ]+", "_", base).strip()
    if not cleaned.lower().endswith(".pdf"):
        cleaned += ".pdf"
    return cleaned


def _row_to_summary(row: Any) -> DocumentSummary:
    keys = row.keys()
    return DocumentSummary(
        id=row["id"],
        file_name=row["file_name"],
        vehicle_model=row["vehicle_model"],
        vehicle_category=row["vehicle_category"] if "vehicle_category" in keys else None,
        model_year=row["model_year"],
        document_type=row["document_type"] if "document_type" in keys and row["document_type"] else "brochure",
        source_type=row["source_type"],
        source_url=row["source_url"],
        is_public=bool(row["is_public"]) if "is_public" in keys else False,
        file_size_bytes=int(row["file_size_bytes"] or 0),
        page_count=int(row["page_count"] or 0),
        chunk_count=int(row["chunk_count"] or 0),
        processing_status=row["processing_status"],
        processing_progress=int(row["processing_progress"]) if "processing_progress" in keys and row["processing_progress"] is not None else 0,
        error_message=row["error_message"],
        embedding_provider=row["embedding_provider"],
        summary=row["summary"],
        uploaded_at=row["uploaded_at"],
        processed_at=row["processed_at"],
    )


def _authorize_doc(conn: Any, doc_id: str, user_id: str, write: bool = False) -> Any:
    row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Brochure document not found.")
    is_public = bool(row["is_public"]) if "is_public" in row.keys() else False
    owner_id = row["owner_id"]
    if write:
        if owner_id != user_id and not (owner_id is None and is_public):
            raise HTTPException(status_code=403, detail="You do not have permission to modify this document.")
    else:
        if not is_public and owner_id != user_id:
            raise HTTPException(status_code=403, detail="You do not have permission to access this document.")
    return row


def _process_document(doc_id: str, file_path: Path, override_model: str | None = None, override_year: str | None = None) -> None:
    """Extract PDF text, chunk, embed/index into SQLite + FTS5, and update document status."""
    with db_session() as conn:
        conn.execute(
            "UPDATE documents SET processing_status = 'processing', processing_progress = 20, error_message = NULL WHERE id = ?",
            (doc_id,),
        )
        doc_row = conn.execute("SELECT file_name, vehicle_model, model_year FROM documents WHERE id = ?", (doc_id,)).fetchone()
    if not doc_row:
        return

    try:
        page_count, chunks, sample_text, summary = extract_and_chunk_pdf(file_path)
        with db_session() as conn:
            conn.execute("UPDATE documents SET processing_progress = 60, page_count = ? WHERE id = ?", (page_count, doc_id))
        detected_model = normalize_model_name(override_model) or (
            doc_row["vehicle_model"]
            if doc_row["vehicle_model"] and doc_row["vehicle_model"] not in ("Auto-detect", "General Hyundai")
            else detect_vehicle_model(doc_row["file_name"], sample_text)
        )
        detected_year = override_year or doc_row["model_year"] or detect_model_year(sample_text, doc_row["file_name"])

        chunk_count, emb_provider = index_document_chunks(doc_id, detected_model, chunks)
        now = utc_now_iso()

        with db_session() as conn:
            conn.execute(
                """
                UPDATE documents
                SET vehicle_model = ?,
                    model_year = ?,
                    page_count = ?,
                    chunk_count = ?,
                    processing_status = 'indexed',
                    processing_progress = 100,
                    error_message = NULL,
                    embedding_provider = ?,
                    summary = ?,
                    processed_at = ?
                WHERE id = ?
                """,
                (detected_model, detected_year, page_count, chunk_count, emb_provider, summary, now, doc_id),
            )
    except Exception as exc:
        logger.exception("Failed processing document %s", doc_id)
        with db_session() as conn:
            conn.execute(
                """
                UPDATE documents
                SET processing_status = 'failed',
                    processing_progress = 0,
                    error_message = ?,
                    processed_at = ?
                WHERE id = ?
                """,
                (str(exc)[:500], utc_now_iso(), doc_id),
            )


def _parse_multipart_upload(content_type: str, body: bytes) -> tuple[str, bytes, dict[str, str]]:
    """Dependency-free RFC 7578 multipart/form-data parser using Python stdlib."""
    raw_msg = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("latin-1") + body
    msg = BytesParser(policy=email_default_policy).parsebytes(raw_msg)
    if not msg.is_multipart():
        raise HTTPException(status_code=400, detail="Expected multipart/form-data upload.")

    file_name: str | None = None
    file_bytes: bytes | None = None
    fields: dict[str, str] = {}

    for part in msg.iter_parts():
        disposition = part.get_content_disposition()
        if disposition != "form-data":
            continue
        name = part.get_param("name", header="content-disposition")
        filename = part.get_filename()
        payload = part.get_payload(decode=True) or b""
        if filename and (name == "file" or file_bytes is None):
            file_name = filename
            file_bytes = payload
        elif name:
            fields[name] = payload.decode("utf-8", errors="ignore").strip()

    if not file_name or file_bytes is None:
        raise HTTPException(status_code=400, detail="No PDF file found in the upload payload (field name: 'file').")
    return file_name, file_bytes, fields


def _list_docs_impl(
    user_id: str,
    model: str | None = None,
    status_filter: str | None = None,
    search: str | None = None,
) -> list[DocumentSummary]:
    sql = "SELECT * FROM documents WHERE (is_public = 1 OR owner_id = ?)"
    params: list[Any] = [user_id]
    if model and model.lower() != "all":
        sql += " AND LOWER(vehicle_model) = ?"
        params.append(model.lower())
    if status_filter and status_filter.lower() != "all":
        sql += " AND LOWER(processing_status) = ?"
        params.append(status_filter.lower())
    if search and search.strip():
        like = f"%{search.strip().lower()}%"
        sql += " AND (LOWER(file_name) LIKE ? OR LOWER(vehicle_model) LIKE ? OR LOWER(COALESCE(summary, '')) LIKE ?)"
        params.extend([like, like, like])
    sql += " ORDER BY uploaded_at DESC"

    with db_session() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_row_to_summary(r) for r in rows]


async def _upload_doc_impl(
    request: Request,
    background_tasks: BackgroundTasks,
    sync: bool,
    current_user: dict[str, Any],
) -> DocumentSummary:
    content_type = request.headers.get("content-type", "")
    if "multipart/form-data" not in content_type.lower():
        raise HTTPException(status_code=400, detail="Upload must use multipart/form-data with a PDF file.")

    body = await request.body()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(body) > max_bytes + 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {settings.MAX_UPLOAD_SIZE_MB} MB upload limit.",
        )

    raw_name, file_bytes, fields = _parse_multipart_upload(content_type, body)
    safe_name = _safe_filename(raw_name)

    if not safe_name.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF brochure files (.pdf) are supported.")
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(file_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"PDF file exceeds the {settings.MAX_UPLOAD_SIZE_MB} MB size limit.",
        )
    if not file_bytes.lstrip()[:8].startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="The uploaded file does not appear to be a valid PDF document.")

    doc_id = str(uuid.uuid4())
    stored_name = f"{doc_id}_{re.sub(r'[^A-Za-z0-9._-]+', '_', safe_name)}"
    dest_path = settings.UPLOAD_DIR / stored_name
    dest_path.write_bytes(file_bytes)

    sha256 = compute_sha256(dest_path)
    # Prevent duplicate uploads per user
    with db_session() as conn:
        dup = conn.execute(
            "SELECT id, file_name FROM documents WHERE sha256 = ? AND owner_id = ?",
            (sha256, current_user["id"]),
        ).fetchone()
        if dup:
            dest_path.unlink(missing_ok=True)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"This exact brochure is already uploaded as '{dup['file_name']}'.",
            )

    provided_model = normalize_model_name(fields.get("vehicle_model"))
    vehicle_model = provided_model or detect_vehicle_model(safe_name)
    vehicle_category = (fields.get("vehicle_category") or "").strip() or None
    model_year = (fields.get("model_year") or "").strip() or None
    now = utc_now_iso()

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO documents (
                id, owner_id, file_name, stored_name, vehicle_model, vehicle_category, model_year,
                document_type, source_type, is_public, file_size_bytes, sha256,
                processing_status, processing_progress, uploaded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'brochure', 'uploaded_pdf', 0, ?, ?, 'pending', 5, ?)
            """,
            (doc_id, current_user["id"], safe_name, stored_name, vehicle_model, vehicle_category, model_year, len(file_bytes), sha256, now),
        )

    log_audit(current_user["id"], "document_uploaded", "document", doc_id, {"file_name": safe_name, "vehicle_model": vehicle_model})

    if sync:
        _process_document(doc_id, dest_path, override_model=provided_model, override_year=model_year)
    else:
        background_tasks.add_task(_process_document, doc_id, dest_path, provided_model, model_year)

    with db_session() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    return _row_to_summary(row)


for _prefix in ("/api/v1/documents", "/api/documents"):
    @router.get(_prefix, response_model=list[DocumentSummary])
    def list_documents(
        model: str | None = Query(default=None),
        status_filter: str | None = Query(default=None, alias="status"),
        search: str | None = Query(default=None),
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> list[DocumentSummary]:
        return _list_docs_impl(current_user["id"], model=model, status_filter=status_filter, search=search)

    @router.get(f"{_prefix}/defaults")
    def list_default_brochures(
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> list[dict[str, Any]]:
        import json

        manifest_path = settings.OFFICIAL_BROCHURES_DIR / "manifest.json"
        if not manifest_path.exists():
            return []
        entries = json.loads(manifest_path.read_text(encoding="utf-8"))
        with db_session() as conn:
            loaded_rows = conn.execute(
                "SELECT sha256, file_name, id, chunk_count, page_count FROM documents WHERE is_public = 1 OR owner_id = ?",
                (current_user["id"],),
            ).fetchall()
        loaded_hashes = {r["sha256"]: r for r in loaded_rows}
        loaded_names = {r["file_name"].lower(): r for r in loaded_rows}

        result: list[dict[str, Any]] = []
        for item in entries:
            pdf_path = settings.OFFICIAL_BROCHURES_DIR / item["file_name"]
            if not pdf_path.exists():
                continue
            sha = compute_sha256(pdf_path)
            existing = loaded_hashes.get(sha) or loaded_names.get(item["file_name"].lower())
            result.append(
                {
                    "file_name": item["file_name"],
                    "vehicle_model": item["vehicle_model"],
                    "vehicle_category": item.get("vehicle_category") or "Vehicle",
                    "model_year": item.get("model_year") or "2026",
                    "file_size_bytes": pdf_path.stat().st_size,
                    "is_loaded": existing is not None,
                    "document_id": existing["id"] if existing else None,
                    "page_count": int(existing["page_count"] or 0) if existing else 0,
                    "chunk_count": int(existing["chunk_count"] or 0) if existing else 0,
                }
            )
        return result

    @router.post(f"{_prefix}/defaults/load", status_code=status.HTTP_201_CREATED)
    def load_default_brochures(
        payload: dict[str, Any] | None = None,
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> dict[str, Any]:
        import json

        manifest_path = settings.OFFICIAL_BROCHURES_DIR / "manifest.json"
        if not manifest_path.exists():
            raise HTTPException(status_code=404, detail="No default Hyundai brochures are bundled on this server.")
        entries = json.loads(manifest_path.read_text(encoding="utf-8"))
        requested_names = None
        if payload and isinstance(payload.get("file_names"), list) and payload["file_names"]:
            requested_names = {str(n).strip().lower() for n in payload["file_names"]}

        with db_session() as conn:
            existing_hashes = {
                r[0]
                for r in conn.execute(
                    "SELECT sha256 FROM documents WHERE is_public = 1 OR owner_id = ?",
                    (current_user["id"],),
                ).fetchall()
            }

        added: list[dict[str, Any]] = []
        skipped: list[str] = []
        settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

        for item in entries:
            fname = item["file_name"]
            if requested_names is not None and fname.lower() not in requested_names:
                continue
            src_path = settings.OFFICIAL_BROCHURES_DIR / fname
            if not src_path.exists():
                continue
            sha = compute_sha256(src_path)
            if sha in existing_hashes:
                skipped.append(fname)
                continue

            doc_id = str(uuid.uuid4())
            stored_name = f"official_{doc_id}_{fname}"
            dest_path = settings.UPLOAD_DIR / stored_name
            dest_path.write_bytes(src_path.read_bytes())
            size_bytes = dest_path.stat().st_size
            now = utc_now_iso()
            model = item["vehicle_model"]
            category = item.get("vehicle_category") or "Vehicle"
            year = item.get("model_year") or "2026"

            with db_session() as conn:
                conn.execute(
                    """
                    INSERT INTO documents (
                        id, owner_id, file_name, stored_name, vehicle_model, vehicle_category, model_year,
                        document_type, source_type, is_public, file_size_bytes, sha256,
                        processing_status, processing_progress, uploaded_at
                    ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'brochure', 'official_uploaded_pdf', 1, ?, ?, 'processing', 30, ?)
                    """,
                    (doc_id, fname, stored_name, model, category, year, size_bytes, sha, now),
                )

            page_count, chunks, _sample, summary = extract_and_chunk_pdf(dest_path)
            chunk_count, emb_provider = index_document_chunks(
                doc_id,
                model,
                chunks,
                force_tfidf=settings.SEED_FAST_INDEX,
            )
            with db_session() as conn:
                conn.execute(
                    """
                    UPDATE documents
                    SET page_count = ?, chunk_count = ?, processing_status = 'indexed',
                        processing_progress = 100, embedding_provider = ?, summary = ?, processed_at = ?
                    WHERE id = ?
                    """,
                    (page_count, chunk_count, emb_provider, summary, utc_now_iso(), doc_id),
                )
            existing_hashes.add(sha)
            added.append({"id": doc_id, "file_name": fname, "vehicle_model": model, "chunk_count": chunk_count})
            log_audit(current_user["id"], "default_brochure_loaded", "document", doc_id, {"file_name": fname})

        return {
            "added_count": len(added),
            "skipped_count": len(skipped),
            "added": added,
            "skipped": skipped,
        }

    @router.post(f"{_prefix}/upload", response_model=DocumentSummary, status_code=status.HTTP_201_CREATED)
    async def upload_document(
        request: Request,
        background_tasks: BackgroundTasks,
        sync: bool = Query(default=False, description="Set true to wait for indexing before returning."),
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> DocumentSummary:
        return await _upload_doc_impl(request, background_tasks, sync, current_user)

    @router.get(f"{_prefix}/{{doc_id}}/status")
    def get_document_status(
        doc_id: str,
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> dict[str, Any]:
        with db_session() as conn:
            row = _authorize_doc(conn, doc_id, current_user["id"], write=False)
        return {
            "id": row["id"],
            "file_name": row["file_name"],
            "processing_status": row["processing_status"],
            "processing_progress": int(row["processing_progress"] or 0),
            "page_count": int(row["page_count"] or 0),
            "chunk_count": int(row["chunk_count"] or 0),
            "error_message": row["error_message"],
        }

    @router.get(f"{_prefix}/{{doc_id}}", response_model=DocumentDetailResponse)
    def get_document(
        doc_id: str,
        include_chunks: bool = Query(default=True),
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> DocumentDetailResponse:
        with db_session() as conn:
            row = _authorize_doc(conn, doc_id, current_user["id"], write=False)
            chunk_rows = []
            if include_chunks:
                chunk_rows = conn.execute(
                    """
                    SELECT id, chunk_index, vehicle_model, page_number, section_title,
                           content, token_estimate, embedding_json, embedding_model
                    FROM document_chunks
                    WHERE document_id = ?
                    ORDER BY chunk_index ASC
                    """,
                    (doc_id,),
                ).fetchall()

        summary = _row_to_summary(row)
        chunks = [
            DocumentChunkResponse(
                id=c["id"],
                chunk_index=int(c["chunk_index"]),
                vehicle_model=c["vehicle_model"],
                page_number=int(c["page_number"]),
                section_title=c["section_title"],
                content=c["content"],
                token_estimate=int(c["token_estimate"] or 0),
                has_embedding=bool(c["embedding_json"]),
                embedding_model=c["embedding_model"],
            )
            for c in chunk_rows
        ]
        return DocumentDetailResponse(**summary.model_dump(), chunks=chunks)

    @router.get(f"{_prefix}/{{doc_id}}/preview")
    @router.get(f"{_prefix}/{{doc_id}}/file")
    def view_document_pdf(
        doc_id: str,
        download: bool = Query(default=False),
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> FileResponse:
        with db_session() as conn:
            row = _authorize_doc(conn, doc_id, current_user["id"], write=False)
        file_path = settings.UPLOAD_DIR / row["stored_name"]
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="Stored PDF file is missing on disk.")
        disposition = "attachment" if download else "inline"
        return FileResponse(
            path=str(file_path),
            media_type="application/pdf",
            headers={"Content-Disposition": f'{disposition}; filename="{row["file_name"]}"'},
        )

    @router.patch(f"{_prefix}/{{doc_id}}", response_model=DocumentSummary)
    def update_document_metadata(
        doc_id: str,
        payload: DocumentUpdateRequest,
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> DocumentSummary:
        with db_session() as conn:
            row = _authorize_doc(conn, doc_id, current_user["id"], write=True)
            new_model = normalize_model_name(payload.vehicle_model) if payload.vehicle_model is not None else row["vehicle_model"]
            new_cat = payload.vehicle_category.strip() if payload.vehicle_category is not None else row["vehicle_category"]
            new_year = payload.model_year.strip() if payload.model_year is not None else row["model_year"]

            conn.execute(
                "UPDATE documents SET vehicle_model = ?, vehicle_category = ?, model_year = ? WHERE id = ?",
                (new_model, new_cat, new_year, doc_id),
            )
            if new_model != row["vehicle_model"]:
                conn.execute("UPDATE document_chunks SET vehicle_model = ? WHERE document_id = ?", (new_model, doc_id))
                conn.execute("UPDATE chunks_fts SET vehicle_model = ? WHERE document_id = ?", (new_model, doc_id))

            updated = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        return _row_to_summary(updated)

    @router.post(f"{_prefix}/{{doc_id}}/reprocess", response_model=DocumentSummary)
    def reprocess_document(
        doc_id: str,
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> DocumentSummary:
        with db_session() as conn:
            row = _authorize_doc(conn, doc_id, current_user["id"], write=True)
        file_path = settings.UPLOAD_DIR / row["stored_name"]
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="Stored PDF file is missing on disk.")

        _process_document(doc_id, file_path)
        log_audit(current_user["id"], "document_reprocessed", "document", doc_id)
        with db_session() as conn:
            updated = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        return _row_to_summary(updated)

    @router.delete(f"{_prefix}/{{doc_id}}", status_code=status.HTTP_200_OK)
    def delete_document(
        doc_id: str,
        current_user: dict[str, Any] = Depends(get_current_user),
    ) -> dict[str, str]:
        with db_session() as conn:
            row = _authorize_doc(conn, doc_id, current_user["id"], write=True)
            stored_name = row["stored_name"]
            remove_document_index(doc_id)
            conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))

        log_audit(current_user["id"], "document_deleted", "document", doc_id, {"file_name": row["file_name"]})
        file_path = settings.UPLOAD_DIR / stored_name
        if file_path.exists():
            try:
                file_path.unlink()
            except OSError:
                pass
        return {"status": "deleted", "id": doc_id}
