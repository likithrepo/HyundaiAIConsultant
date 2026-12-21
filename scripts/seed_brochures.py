"""CLI helper to bulk-ingest official Hyundai PDF brochures from any local directory."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.config import settings  # noqa: E402
from app.database import db_session, init_db, utc_now_iso  # noqa: E402
from app.pdf_processor import (  # noqa: E402
    compute_sha256,
    detect_model_year,
    detect_vehicle_model,
    extract_and_chunk_pdf,
)
from app.rag_engine import index_document_chunks  # noqa: E402
import uuid  # noqa: E402


def ingest_folder(folder: Path) -> None:
    init_db()
    pdfs = sorted(folder.glob("*.pdf"))
    if not pdfs:
        print(f"No PDF files found in {folder}")
        return

    for pdf_path in pdfs:
        sha = compute_sha256(pdf_path)
        with db_session() as conn:
            exists = conn.execute("SELECT id FROM documents WHERE sha256 = ?", (sha,)).fetchone()
        if exists:
            print(f"[SKIP] Already indexed: {pdf_path.name}")
            continue

        doc_id = str(uuid.uuid4())
        stored_name = f"{doc_id}_{pdf_path.name.replace(' ', '_')}"
        dest = settings.UPLOAD_DIR / stored_name
        dest.write_bytes(pdf_path.read_bytes())

        page_count, chunks, sample_text, summary = extract_and_chunk_pdf(dest)
        model = detect_vehicle_model(pdf_path.name, sample_text)
        year = detect_model_year(sample_text, pdf_path.name)
        now = utc_now_iso()

        with db_session() as conn:
            conn.execute(
                """
                INSERT INTO documents (
                    id, owner_id, file_name, stored_name, vehicle_model, model_year,
                    source_type, file_size_bytes, sha256, page_count, chunk_count,
                    processing_status, summary, uploaded_at
                ) VALUES (?, NULL, ?, ?, ?, ?, 'uploaded_pdf', ?, ?, ?, 0, 'processing', ?, ?)
                """,
                (doc_id, pdf_path.name, stored_name, model, year, dest.stat().st_size, sha, page_count, summary, now),
            )

        chunk_count, emb_provider = index_document_chunks(doc_id, model, chunks)
        with db_session() as conn:
            conn.execute(
                """
                UPDATE documents
                SET chunk_count = ?, processing_status = 'indexed',
                    embedding_provider = ?, processed_at = ?
                WHERE id = ?
                """,
                (chunk_count, emb_provider, utc_now_iso(), doc_id),
            )
        print(f"[OK] Indexed {pdf_path.name} -> {model} ({page_count} pages, {chunk_count} chunks, {emb_provider})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest Hyundai PDF brochures into the RAG database.")
    parser.add_argument("folder", type=Path, help="Path to directory containing .pdf brochures")
    args = parser.parse_args()
    ingest_folder(args.folder)
