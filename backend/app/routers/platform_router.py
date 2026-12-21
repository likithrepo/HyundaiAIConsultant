"""Platform routes: Dashboard Overview, Dynamic Vehicle Explorer, Recommend, Settings, Audit Logs, and /health."""

from __future__ import annotations

import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from ..agent import run_consultant_agent
from ..guardrails import check_automotive_guardrail
from ..auth import (
    get_current_user,
    hash_password,
    revoke_all_user_sessions,
    validate_password_strength,
    verify_password,
)
from ..config import settings
from ..database import db_session, deserialize_json, log_audit, serialize_json, utc_now_iso
from ..mongo_store import mongo_status, sync_user_record
from ..models import (
    ChangePasswordRequest,
    CompareRequest,
    PreferencesUpdateRequest,
    RecommendRequest,
    UpdateProfileRequest,
)
from ..rag_engine import get_index_stats

router = APIRouter(tags=["Platform & Vehicles"])

_VARIANT_PAT = re.compile(
    r"\b(Executive|Prestige|Platinum|Signature Knight|Signature|Era|Magna Executive|Magna|Sportz \(O\)|Sportz|Asta \(O\)|Asta|Knight Edition|SX CNG|S CNG|SX\(O\)|SX\+|SX|EX|E|S)\b"
)


@router.get("/health", tags=["Health"])
def root_health() -> dict[str, Any]:
    db_ok = True
    try:
        with db_session() as conn:
            conn.execute("SELECT 1").fetchone()
    except Exception:
        db_ok = False

    vector_stats = {"indexed_documents": 0, "total_chunks": 0}
    try:
        vector_stats = get_index_stats()
    except Exception:
        pass

    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.APP_NAME,
        "database_connected": db_ok,
        "vector_index_ready": db_ok,
        "indexed_documents": vector_stats["indexed_documents"],
        "total_chunks": vector_stats["total_chunks"],
        "ai_provider": settings.active_chat_provider(),
        "ai_configured": bool(settings.GEMINI_API_KEY),
        "smtp_configured": settings.smtp_configured(),
        "mongodb": mongo_status(),
    }


@router.get("/api/v1/dashboard/overview")
def dashboard_overview(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    uid = current_user["id"]
    with db_session() as conn:
        total_docs = int(
            conn.execute(
                "SELECT COUNT(*) FROM documents WHERE is_public = 1 OR owner_id = ?", (uid,)
            ).fetchone()[0]
        )
        processed_docs = int(
            conn.execute(
                "SELECT COUNT(*) FROM documents WHERE processing_status = 'indexed' AND (is_public = 1 OR owner_id = ?)",
                (uid,),
            ).fetchone()[0]
        )
        total_convs = int(
            conn.execute("SELECT COUNT(*) FROM conversations WHERE user_id = ?", (uid,)).fetchone()[0]
        )
        models_rows = conn.execute(
            """
            SELECT DISTINCT vehicle_model FROM documents
            WHERE processing_status = 'indexed' AND (is_public = 1 OR owner_id = ?)
            ORDER BY vehicle_model ASC
            """,
            (uid,),
        ).fetchall()
        recent_convs = [
            dict(r)
            for r in conn.execute(
                """
                SELECT c.id, c.title, c.updated_at,
                       (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
                FROM conversations c
                WHERE c.user_id = ?
                ORDER BY c.updated_at DESC
                LIMIT 5
                """,
                (uid,),
            ).fetchall()
        ]
        recent_docs = [
            dict(r)
            for r in conn.execute(
                """
                SELECT id, file_name, vehicle_model, processing_status, page_count, chunk_count, uploaded_at, is_public
                FROM documents
                WHERE is_public = 1 OR owner_id = ?
                ORDER BY uploaded_at DESC
                LIMIT 5
                """,
                (uid,),
            ).fetchall()
        ]
        recent_audit = [
            dict(r)
            for r in conn.execute(
                """
                SELECT id, action, resource_type, resource_id, timestamp
                FROM audit_logs
                WHERE user_id = ?
                ORDER BY timestamp DESC
                LIMIT 8
                """,
                (uid,),
            ).fetchall()
        ]

    models_list = [r[0] for r in models_rows]
    return {
        "kpis": {
            "total_documents": total_docs,
            "processed_documents": processed_docs,
            "total_conversations": total_convs,
            "available_models": len(models_list),
        },
        "models": models_list,
        "recent_conversations": recent_convs,
        "recent_documents": recent_docs,
        "recent_activity": recent_audit,
    }


def _extract_variants_from_text(text: str) -> list[str]:
    found: list[str] = []
    for line in text.splitlines():
        if re.search(r"variant|trim|lineup|hierarchy|executive|prestige|platinum|signature|asta|sportz|magna|era", line, re.IGNORECASE):
            for match in _VARIANT_PAT.findall(line):
                if match not in found and len(match) > 1:
                    found.append(match)
    return found[:10]


@router.get("/api/v1/vehicles")
def list_vehicles(
    search: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> list[dict[str, Any]]:
    """Dynamically list Hyundai vehicle models strictly from indexed brochures accessible to the user."""
    uid = current_user["id"]
    with db_session() as conn:
        docs = conn.execute(
            """
            SELECT id, file_name, vehicle_model, vehicle_category, model_year, page_count,
                   chunk_count, summary, source_type, is_public, uploaded_at
            FROM documents
            WHERE processing_status = 'indexed' AND (is_public = 1 OR owner_id = ?)
            ORDER BY vehicle_model ASC, uploaded_at DESC
            """,
            (uid,),
        ).fetchall()

        chunks_by_model: dict[str, list[str]] = {}
        for r in conn.execute(
            """
            SELECT c.vehicle_model, c.content
            FROM document_chunks c
            JOIN documents d ON d.id = c.document_id
            WHERE d.processing_status = 'indexed' AND (d.is_public = 1 OR d.owner_id = ?)
            """,
            (uid,),
        ).fetchall():
            chunks_by_model.setdefault(r["vehicle_model"], []).append(r["content"])

    grouped: dict[str, dict[str, Any]] = {}
    for d in docs:
        model = d["vehicle_model"]
        if search and search.strip() and search.strip().lower() not in model.lower():
            continue
        entry = grouped.setdefault(
            model,
            {
                "id": model.lower().replace(" ", "-"),
                "name": model,
                "category": d["vehicle_category"],
                "document_count": 0,
                "page_count": 0,
                "chunk_count": 0,
                "model_years": set(),
                "summary": d["summary"],
                "documents": [],
                "variants": [],
            },
        )
        entry["document_count"] += 1
        entry["page_count"] += int(d["page_count"] or 0)
        entry["chunk_count"] += int(d["chunk_count"] or 0)
        if d["model_year"]:
            entry["model_years"].add(d["model_year"])
        entry["documents"].append(
            {
                "id": d["id"],
                "file_name": d["file_name"],
                "model_year": d["model_year"],
                "is_public": bool(d["is_public"]),
            }
        )

    results: list[dict[str, Any]] = []
    for model, entry in grouped.items():
        combined_text = "\n".join(chunks_by_model.get(model, []))
        entry["variants"] = _extract_variants_from_text(combined_text)
        entry["model_years"] = sorted(entry["model_years"], reverse=True)
        if not entry["category"]:
            low = combined_text.lower()
            if "compact sedan" in low:
                entry["category"] = "Compact Sedan"
            elif "hatchback" in low:
                entry["category"] = "Premium Hatchback"
            elif "6-seater" in low or "7-seater" in low or "3-row" in low:
                entry["category"] = "3-Row SUV"
            elif "suv" in low:
                entry["category"] = "SUV"
            elif "market" in model.lower():
                entry["category"] = "Market Report"
            else:
                entry["category"] = "Indexed Brochure"
        results.append(entry)

    return results


@router.get("/api/v1/vehicles/{vehicle_id}")
def get_vehicle_detail(
    vehicle_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    vehicles = list_vehicles(current_user=current_user)
    for v in vehicles:
        if v["id"] == vehicle_id.lower() or v["name"].lower() == vehicle_id.lower():
            return v
    raise HTTPException(status_code=404, detail="Vehicle not found in indexed brochures.")


@router.get("/api/v1/vehicles/{vehicle_id}/variants")
def get_vehicle_variants(
    vehicle_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    detail = get_vehicle_detail(vehicle_id, current_user)
    return {"vehicle": detail["name"], "variants": detail["variants"]}


@router.post("/api/v1/vehicles/compare")
def v1_compare_vehicles(
    payload: CompareRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    va = payload.vehicle_a.strip()
    vb = payload.vehicle_b.strip()
    raw_guard = check_automotive_guardrail(f"Compare {va} vs {vb}")
    if not raw_guard.allowed:
        return {
            "vehicle_a": va,
            "vehicle_b": vb,
            "answer": raw_guard.refusal_message or "I can only reply about Hyundai 4-wheeler cars.",
            "citations": [],
            "metadata": {
                "intent": "off_topic",
                "provider": f"guardrail:{raw_guard.layer}",
                "grounded": False,
                "support_status": "unsupported",
                "source_origin": "domain_guard",
                "guardrail": raw_guard.to_metadata(),
                "chunks_retrieved": 0,
            },
        }
    cats = ", ".join(payload.categories) if payload.categories else "Engine, Safety, Comfort, Technology, Dimensions"
    variant_note = f" Focus specifically on variants: {payload.variant_focus}." if payload.variant_focus else ""
    if va.lower() == vb.lower():
        query = f"Compare variants across the Hyundai {va} brochure covering {cats}.{variant_note}"
        models = [va]
    else:
        query = f"Compare Hyundai {va} vs Hyundai {vb} across {cats}.{variant_note}"
        models = [va, vb]
    result = run_consultant_agent(query=query, model_filter=models, top_k=14, user_id=current_user["id"])
    return {
        "vehicle_a": va,
        "vehicle_b": vb,
        "answer": result["answer"],
        "citations": result["citations"],
        "metadata": result["metadata"],
    }


@router.post("/api/v1/vehicles/recommend")
def recommend_vehicle(
    payload: RecommendRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    extras = []
    if payload.budget:
        extras.append(f"Budget: {payload.budget}")
    if payload.passengers:
        extras.append(f"Passengers: {payload.passengers}")
    if payload.fuel_preference:
        extras.append(f"Fuel preference: {payload.fuel_preference}")
    if payload.transmission_preference:
        extras.append(f"Transmission: {payload.transmission_preference}")
    if payload.usage:
        extras.append(f"Usage: {payload.usage}")
    prompt = "Recommend the most suitable Hyundai vehicle based on these customer requirements: " + payload.requirements
    if extras:
        prompt += " | Constraints: " + ", ".join(extras)
    return run_consultant_agent(query=prompt, user_id=current_user["id"], top_k=14)


# ---------- Settings ----------

@router.get("/api/v1/settings/profile")
def get_profile_settings(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db_session() as conn:
        pref = conn.execute(
            "SELECT theme, default_compare_categories, include_citations FROM user_preferences WHERE user_id = ?",
            (current_user["id"],),
        ).fetchone()
    return {
        "user": {
            "id": current_user["id"],
            "full_name": current_user["full_name"],
            "email": current_user["email"],
            "role": current_user["role"],
            "is_verified": bool(current_user.get("is_verified", True)),
            "created_at": current_user["created_at"],
            "last_login_at": current_user.get("last_login_at"),
        },
        "preferences": {
            "theme": pref["theme"] if pref else "light",
            "default_compare_categories": deserialize_json(
                pref["default_compare_categories"], default=["Engine & Performance", "Safety", "Comfort", "Technology"]
            )
            if pref
            else ["Engine & Performance", "Safety", "Comfort", "Technology"],
            "include_citations": bool(pref["include_citations"]) if pref else True,
        },
    }


@router.put("/api/v1/settings/profile")
def update_profile_settings(
    payload: UpdateProfileRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    name = payload.full_name.strip()
    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Full name must be at least 2 characters.")
    now = utc_now_iso()
    with db_session() as conn:
        conn.execute("UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?", (name, now, current_user["id"]))
        updated_user = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
    sync_user_record(updated_user)
    log_audit(current_user["id"], "profile_updated", "user", current_user["id"])
    return {"status": "updated", "full_name": name}


@router.put("/api/v1/settings/password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, str]:
    email_low = (current_user.get("email") or "").strip().lower()
    if email_low == settings.DEMO_USER_EMAIL.strip().lower() or email_low.endswith(".local"):
        raise HTTPException(
            status_code=403,
            detail="Password changes are disabled for the shared demo account. Sign in with your email account to manage passwords.",
        )
    pw_err = validate_password_strength(payload.new_password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)
    with db_session() as conn:
        row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (current_user["id"],)).fetchone()
        if not row or not verify_password(payload.current_password, row["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect.")
        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(payload.new_password), utc_now_iso(), current_user["id"]),
        )
        updated_user = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
    sync_user_record(updated_user)
    revoke_all_user_sessions(current_user["id"])
    log_audit(current_user["id"], "password_changed", "user", current_user["id"])
    return {"status": "password_changed", "message": "Password updated successfully."}


@router.put("/api/v1/settings/preferences")
def update_preferences(
    payload: PreferencesUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    now = utc_now_iso()
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO user_preferences (user_id, theme, default_compare_categories, include_citations, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                theme = excluded.theme,
                default_compare_categories = excluded.default_compare_categories,
                include_citations = excluded.include_citations,
                updated_at = excluded.updated_at
            """,
            (
                current_user["id"],
                payload.theme,
                serialize_json(payload.default_compare_categories),
                1 if payload.include_citations else 0,
                now,
            ),
        )
    return {"status": "updated", "preferences": payload.model_dump()}
