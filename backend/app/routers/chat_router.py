"""Chat, conversation management, comparison studio, and system status routes."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from ..agent import run_consultant_agent
from ..auth import get_current_user
from ..config import settings
from ..guardrails import check_automotive_guardrail
from ..database import db_session, deserialize_json, serialize_json, utc_now_iso
from ..models import (
    ChatRequest,
    ChatResponse,
    Citation,
    CompareRequest,
    CompareResponse,
    ConversationDetailResponse,
    ConversationSummary,
    MessageResponse,
    SystemStatusResponse,
)
from ..rag_engine import get_index_stats

router = APIRouter(prefix="/api", tags=["Chat & Assistant"])


def _title_from_message(text: str) -> str:
    clean = " ".join(text.strip().split())
    if len(clean) <= 58:
        return clean
    return clean[:55].rsplit(" ", 1)[0] + "..."


def _row_to_message(row: Any) -> MessageResponse:
    raw_cits = deserialize_json(row["citations_json"], default=[]) or []
    citations = [Citation(**c) for c in raw_cits]
    meta = deserialize_json(row["metadata_json"], default={}) or {}
    return MessageResponse(
        id=row["id"],
        conversation_id=row["conversation_id"],
        role=row["role"],
        content=row["content"],
        citations=citations,
        metadata=meta,
        created_at=row["created_at"],
    )


@router.get("/system/status", response_model=SystemStatusResponse)
def system_status(current_user: dict[str, Any] = Depends(get_current_user)) -> SystemStatusResponse:
    stats = get_index_stats(user_id=current_user["id"])
    chat_provider = settings.active_chat_provider()
    emb_provider = settings.active_embedding_provider()
    chat_model = settings.GEMINI_CHAT_MODEL if chat_provider == "gemini" else "extractive-rag-v1"
    emb_model = settings.GEMINI_EMBEDDING_MODEL if emb_provider == "gemini" else "tfidf+fts5-bm25"
    return SystemStatusResponse(
        app_name=settings.APP_NAME,
        chat_provider=chat_provider,
        chat_model=chat_model,
        embedding_provider=emb_provider,
        embedding_model=emb_model,
        smtp_configured=settings.smtp_configured(),
        indexed_documents=stats["indexed_documents"],
        total_chunks=stats["total_chunks"],
        models_available=stats["models_available"],
        demo_login_enabled=settings.SEED_DEMO_USER,
        demo_email=settings.DEMO_USER_EMAIL if settings.SEED_DEMO_USER else None,
    )


@router.get("/conversations", response_model=list[ConversationSummary])
def list_conversations(current_user: dict[str, Any] = Depends(get_current_user)) -> list[ConversationSummary]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT c.id, c.title, c.created_at, c.updated_at,
                   COUNT(m.id) AS message_count,
                   (SELECT content FROM messages m2 WHERE m2.conversation_id = c.id ORDER BY m2.created_at DESC LIMIT 1) AS last_content
            FROM conversations c
            LEFT JOIN messages m ON m.conversation_id = c.id
            WHERE c.user_id = ?
            GROUP BY c.id
            ORDER BY c.updated_at DESC
            """,
            (current_user["id"],),
        ).fetchall()

    results: list[ConversationSummary] = []
    for r in rows:
        preview = None
        if r["last_content"]:
            preview = " ".join(r["last_content"].split())[:90]
        results.append(
            ConversationSummary(
                id=r["id"],
                title=r["title"],
                created_at=r["created_at"],
                updated_at=r["updated_at"],
                message_count=int(r["message_count"] or 0),
                last_message_preview=preview,
            )
        )
    return results


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailResponse)
def get_conversation(
    conversation_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ConversationDetailResponse:
    with db_session() as conn:
        conv = conn.execute(
            "SELECT * FROM conversations WHERE id = ? AND user_id = ?",
            (conversation_id, current_user["id"]),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        msg_rows = conn.execute(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
            (conversation_id,),
        ).fetchall()

    messages = [_row_to_message(m) for m in msg_rows]
    return ConversationDetailResponse(
        id=conv["id"],
        title=conv["title"],
        created_at=conv["created_at"],
        updated_at=conv["updated_at"],
        message_count=len(messages),
        last_message_preview=messages[-1].content[:90] if messages else None,
        messages=messages,
    )


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_200_OK)
def delete_conversation(
    conversation_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, str]:
    with db_session() as conn:
        cur = conn.execute(
            "DELETE FROM conversations WHERE id = ? AND user_id = ?",
            (conversation_id, current_user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    return {"status": "deleted", "id": conversation_id}


@router.post("/chat", response_model=ChatResponse)
def chat_with_assistant(
    payload: ChatRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> ChatResponse:
    question = payload.message.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    now = utc_now_iso()
    conversation_id = payload.conversation_id
    history: list[dict[str, str]] = []
    conv_title = _title_from_message(question)

    with db_session() as conn:
        if conversation_id:
            conv = conn.execute(
                "SELECT id, title FROM conversations WHERE id = ? AND user_id = ?",
                (conversation_id, current_user["id"]),
            ).fetchone()
            if not conv:
                raise HTTPException(status_code=404, detail="Conversation not found.")
            conv_title = conv["title"]
            prev_rows = conn.execute(
                "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 6",
                (conversation_id,),
            ).fetchall()
            history = [{"role": r["role"], "content": r["content"]} for r in reversed(prev_rows)]
        else:
            conversation_id = str(uuid.uuid4())
            conn.execute(
                "INSERT INTO conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                (conversation_id, current_user["id"], conv_title, now, now),
            )

    agent_result = run_consultant_agent(
        query=question,
        history=history,
        model_filter=payload.model_filter,
        top_k=payload.top_k,
        user_id=current_user["id"],
    )

    user_msg_id = str(uuid.uuid4())
    asst_msg_id = str(uuid.uuid4())
    asst_now = utc_now_iso()

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO messages (id, conversation_id, role, content, citations_json, metadata_json, created_at)
            VALUES (?, ?, 'user', ?, NULL, NULL, ?)
            """,
            (user_msg_id, conversation_id, question, now),
        )
        conn.execute(
            """
            INSERT INTO messages (id, conversation_id, role, content, citations_json, metadata_json, created_at)
            VALUES (?, ?, 'assistant', ?, ?, ?, ?)
            """,
            (
                asst_msg_id,
                conversation_id,
                agent_result["answer"],
                serialize_json(agent_result["citations"]),
                serialize_json(agent_result["metadata"]),
                asst_now,
            ),
        )
        conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (asst_now, conversation_id))

    user_msg = MessageResponse(
        id=user_msg_id,
        conversation_id=conversation_id,
        role="user",
        content=question,
        citations=[],
        metadata={},
        created_at=now,
    )
    asst_msg = MessageResponse(
        id=asst_msg_id,
        conversation_id=conversation_id,
        role="assistant",
        content=agent_result["answer"],
        citations=[Citation(**c) for c in agent_result["citations"]],
        metadata=agent_result["metadata"],
        created_at=asst_now,
    )

    return ChatResponse(
        conversation_id=conversation_id,
        conversation_title=conv_title,
        user_message=user_msg,
        assistant_message=asst_msg,
    )


@router.post("/compare", response_model=CompareResponse)
def compare_vehicles(
    payload: CompareRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> CompareResponse:
    va = payload.vehicle_a.strip()
    vb = payload.vehicle_b.strip()
    # Guard raw vehicle names BEFORE prepending "Hyundai" so non-Hyundai brands / non-4-wheelers cannot bypass
    raw_guard = check_automotive_guardrail(f"Compare {va} vs {vb}")
    if not raw_guard.allowed:
        return CompareResponse(
            vehicle_a=va,
            vehicle_b=vb,
            answer=raw_guard.refusal_message or "I can only reply about Hyundai 4-wheeler cars.",
            citations=[],
            metadata={
                "intent": "off_topic",
                "provider": f"guardrail:{raw_guard.layer}",
                "grounded": False,
                "support_status": "unsupported",
                "source_origin": "domain_guard",
                "guardrail": raw_guard.to_metadata(),
                "chunks_retrieved": 0,
            },
        )
    cats = ", ".join(payload.categories) if payload.categories else "Engine & Performance, Safety, Comfort, Technology, Dimensions"
    variant_note = f" Focus specifically on variants: {payload.variant_focus}." if payload.variant_focus else ""
    if va.lower() == vb.lower():
        query = (
            f"Compare variants across the Hyundai {va} brochure covering {cats}."
            f"{variant_note} Provide a structured Markdown comparison table with inline citations."
        )
        models = [va]
    else:
        query = (
            f"Compare Hyundai {va} vs Hyundai {vb} across {cats}."
            f"{variant_note} Provide a structured Markdown comparison table, key differences, and consultative guidance with inline citations."
        )
        models = [va, vb]

    result = run_consultant_agent(query=query, model_filter=models, top_k=14, user_id=current_user["id"])
    return CompareResponse(
        vehicle_a=va,
        vehicle_b=vb,
        answer=result["answer"],
        citations=[Citation(**c) for c in result["citations"]],
        metadata=result["metadata"],
    )
