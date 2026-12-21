"""Hybrid RAG engine combining vector embeddings, TF-IDF cosine similarity, and SQLite FTS5 BM25."""

from __future__ import annotations

import logging
import math
import re
import threading
import time
import uuid
from collections import OrderedDict
from dataclasses import dataclass
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .config import settings
from .database import db_session, deserialize_json, serialize_json, utc_now_iso
from .pdf_processor import ExtractedChunk

logger = logging.getLogger(__name__)

_STOPWORDS = {
    "a", "an", "the", "and", "or", "but", "if", "then", "else", "for", "of", "to", "in", "on",
    "at", "by", "with", "from", "as", "is", "are", "was", "were", "be", "been", "being", "it",
    "its", "this", "that", "these", "those", "which", "who", "what", "when", "where", "why",
    "how", "can", "could", "should", "would", "do", "does", "did", "have", "has", "had", "me",
    "my", "we", "our", "you", "your", "i", "about", "into", "more", "most", "some", "any",
    "tell", "give", "list", "show", "compare", "between", "vs", "versus", "hyundai", "car",
    "vehicle", "model", "brochure", "please", "want", "need", "choose", "best", "better",
}


@dataclass
class RetrievedChunk:
    chunk_id: str
    document_id: str
    file_name: str
    vehicle_model: str
    page_number: int
    section_title: str
    content: str
    score: float
    retrieval_method: str
    source_type: str
    source_url: str | None


# Fast in-process caches (invalidated automatically whenever documents are indexed/deleted)
_genai_client: Any = None
_genai_lock = threading.Lock()
_query_emb_cache: OrderedDict[tuple[str, str], np.ndarray] = OrderedDict()
_chunk_vec_cache: dict[str, tuple[str, np.ndarray]] = {}  # chunk_id -> (embedding_model, normalized float32 vec)
_tfidf_cache: dict[tuple[Any, ...], tuple[TfidfVectorizer, Any, list[str]]] = {}
_CACHE_VERSION = 0


def _get_genai_client() -> Any:
    """Return a shared thread-safe google-genai Client to reuse TLS connections."""
    global _genai_client
    if not settings.GEMINI_API_KEY:
        return None
    if _genai_client is None:
        with _genai_lock:
            if _genai_client is None:
                from google import genai

                _genai_client = genai.Client(api_key=settings.GEMINI_API_KEY)
    return _genai_client


def invalidate_rag_caches() -> None:
    """Clear in-memory vector and TF-IDF caches after any brochure upload/reindex/delete."""
    global _CACHE_VERSION
    _CACHE_VERSION += 1
    _chunk_vec_cache.clear()
    _tfidf_cache.clear()


def _cosine_vec(a: list[float], b: list[float]) -> float:
    va = np.asarray(a, dtype=np.float32)
    vb = np.asarray(b, dtype=np.float32)
    denom = float(np.linalg.norm(va) * np.linalg.norm(vb))
    if denom == 0.0:
        return 0.0
    return float(np.dot(va, vb) / denom)


def _embed_texts(texts: list[str]) -> tuple[list[list[float]] | None, str]:
    """Generate dense embeddings via configured provider, returning (None, 'tfidf') on fallback."""
    provider = settings.active_embedding_provider()
    if provider == "tfidf" or not texts:
        return None, "tfidf"

    if provider == "gemini" and settings.GEMINI_API_KEY:
        try:
            client = _get_genai_client()
            if client is None:
                return None, "tfidf"
            vectors: list[list[float]] = []
            # Batch in chunks of 64 to respect API limits
            for i in range(0, len(texts), 64):
                batch = texts[i : i + 64]
                resp = client.models.embed_content(
                    model=settings.GEMINI_EMBEDDING_MODEL,
                    contents=batch,
                )
                for emb in resp.embeddings:
                    vectors.append(list(emb.values))
            if len(vectors) == len(texts):
                return vectors, f"gemini:{settings.GEMINI_EMBEDDING_MODEL}"
        except Exception as exc:
            logger.warning("Gemini embedding unavailable, falling back to TF-IDF + FTS5: %s", exc)

    return None, "tfidf"


def _embed_query(query: str, target_model: str | None) -> np.ndarray | None:
    """Embed a single query with LRU caching & normalized float32 output."""
    if not target_model or target_model == "tfidf":
        return None
    cache_key = (target_model, query.strip().lower())
    cached = _query_emb_cache.get(cache_key)
    if cached is not None:
        _query_emb_cache.move_to_end(cache_key)
        return cached
    if target_model.startswith("gemini:") and settings.GEMINI_API_KEY:
        model_name = target_model.split(":", 1)[1]
        try:
            client = _get_genai_client()
            if client is None:
                return None
            resp = client.models.embed_content(model=model_name, contents=query)
            vec = np.asarray(resp.embeddings[0].values, dtype=np.float32)
            norm = float(np.linalg.norm(vec))
            if norm > 0.0:
                vec = vec / norm
            _query_emb_cache[cache_key] = vec
            if len(_query_emb_cache) > 128:
                _query_emb_cache.popitem(last=False)
            return vec
        except Exception as exc:
            logger.warning("Gemini query embedding failed: %s", exc)
            return None
    return None


def index_document_chunks(
    document_id: str,
    vehicle_model: str,
    chunks: list[ExtractedChunk],
    force_tfidf: bool = False,
) -> tuple[int, str]:
    """Persist chunks, compute embeddings (if configured), and update FTS5 index."""
    texts = [f"{vehicle_model} | {c.section_title}\n{c.content}" for c in chunks]
    if force_tfidf:
        vectors, emb_label = None, "tfidf"
    else:
        vectors, emb_label = _embed_texts(texts)
    now = utc_now_iso()

    with db_session() as conn:
        # Clear any existing chunks for re-indexing
        conn.execute("DELETE FROM chunks_fts WHERE document_id = ?", (document_id,))
        conn.execute("DELETE FROM document_chunks WHERE document_id = ?", (document_id,))

        for idx, chunk in enumerate(chunks):
            chunk_id = str(uuid.uuid4())
            vec_json = serialize_json(vectors[idx]) if vectors is not None else None
            conn.execute(
                """
                INSERT INTO document_chunks (
                    id, document_id, chunk_index, vehicle_model, page_number,
                    section_title, content, token_estimate, embedding_json,
                    embedding_model, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    chunk_id,
                    document_id,
                    chunk.chunk_index,
                    vehicle_model,
                    chunk.page_number,
                    chunk.section_title,
                    chunk.content,
                    chunk.token_estimate,
                    vec_json,
                    emb_label if vectors is not None else "tfidf",
                    now,
                ),
            )
            conn.execute(
                """
                INSERT INTO chunks_fts (chunk_id, document_id, vehicle_model, section_title, content)
                VALUES (?, ?, ?, ?, ?)
                """,
                (chunk_id, document_id, vehicle_model, chunk.section_title or "", chunk.content),
            )

    invalidate_rag_caches()
    return len(chunks), emb_label


def remove_document_index(document_id: str) -> None:
    with db_session() as conn:
        conn.execute("DELETE FROM chunks_fts WHERE document_id = ?", (document_id,))
        conn.execute("DELETE FROM document_chunks WHERE document_id = ?", (document_id,))
    invalidate_rag_caches()


def _extract_fts_terms(query: str) -> list[str]:
    tokens = re.findall(r"[A-Za-z0-9]+", query.lower())
    filtered = [t for t in tokens if len(t) >= 2 and t not in _STOPWORDS]
    # Deduplicate while preserving order
    seen: set[str] = set()
    result: list[str] = []
    for tok in filtered:
        if tok not in seen:
            seen.add(tok)
            result.append(tok)
    return result[:12]


def _load_indexed_rows(
    model_filter: list[str] | None = None,
    user_id: str | None = None,
) -> list[dict[str, Any]]:
    query_sql = """
        SELECT
            c.id AS chunk_id,
            c.document_id,
            c.vehicle_model,
            c.page_number,
            c.section_title,
            c.content,
            c.embedding_json,
            c.embedding_model,
            d.file_name,
            d.source_type,
            d.source_url
        FROM document_chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE d.processing_status = 'indexed'
    """
    params: list[Any] = []
    if user_id:
        query_sql += " AND (d.is_public = 1 OR d.owner_id = ?)"
        params.append(user_id)
    if model_filter:
        placeholders = ",".join("?" for _ in model_filter)
        query_sql += f" AND LOWER(c.vehicle_model) IN ({placeholders})"
        params.extend([m.lower() for m in model_filter])

    with db_session() as conn:
        rows = conn.execute(query_sql, params).fetchall()
    return [dict(r) for r in rows]


def _bm25_scores(query: str, valid_chunk_ids: set[str]) -> dict[str, float]:
    """Run SQLite FTS5 BM25 query and convert lower-is-better rank into normalized [0, 1] score."""
    terms = _extract_fts_terms(query)
    if not terms or not valid_chunk_ids:
        return {}
    match_expr = " OR ".join(f'"{t}"*' for t in terms)
    try:
        with db_session() as conn:
            rows = conn.execute(
                """
                SELECT chunk_id, bm25(chunks_fts) AS rank
                FROM chunks_fts
                WHERE chunks_fts MATCH ?
                ORDER BY rank
                LIMIT 80
                """,
                (match_expr,),
            ).fetchall()
    except Exception:
        return {}

    raw: dict[str, float] = {}
    for row in rows:
        cid = row["chunk_id"]
        if cid in valid_chunk_ids:
            # SQLite bm25 returns negative values (more negative = better match)
            raw[cid] = max(0.0, -float(row["rank"]))
    if not raw:
        return {}
    max_val = max(raw.values()) or 1.0
    return {k: v / max_val for k, v in raw.items()}


def _tfidf_scores(query: str, rows: list[dict[str, Any]], cache_key: tuple[Any, ...] | None = None) -> dict[str, float]:
    """Compute TF-IDF cosine similarity with cached fitted matrix per model subset."""
    if not rows:
        return {}
    try:
        cached = _tfidf_cache.get(cache_key) if cache_key is not None else None
        if cached is not None:
            vectorizer, matrix, chunk_ids = cached
        else:
            corpus = [
                f"{r['vehicle_model']} {r['section_title'] or ''} {r['content']}"
                for r in rows
            ]
            chunk_ids = [r["chunk_id"] for r in rows]
            vectorizer = TfidfVectorizer(
                lowercase=True,
                stop_words="english",
                ngram_range=(1, 2),
                sublinear_tf=True,
                max_features=12000,
            )
            matrix = vectorizer.fit_transform(corpus)
            if cache_key is not None:
                if len(_tfidf_cache) > 64:
                    _tfidf_cache.clear()
                _tfidf_cache[cache_key] = (vectorizer, matrix, chunk_ids)
        q_vec = vectorizer.transform([query])
        sims = cosine_similarity(q_vec, matrix).flatten()
        return {chunk_ids[i]: float(sims[i]) for i in range(len(chunk_ids)) if sims[i] > 0.0}
    except ValueError:
        return {}


def _dense_scores(query: str, rows: list[dict[str, Any]]) -> tuple[dict[str, float], str | None]:
    """Compute vectorized dense cosine similarity using cached normalized float32 vectors."""
    emb_models = [r["embedding_model"] for r in rows if r.get("embedding_json") and r.get("embedding_model") and r["embedding_model"] != "tfidf"]
    if not emb_models:
        return {}, None
    primary_model = max(set(emb_models), key=emb_models.count)
    q_vec = _embed_query(query, primary_model)
    if q_vec is None:
        return {}, None

    cand_ids: list[str] = []
    cand_vecs: list[np.ndarray] = []
    for r in rows:
        if r.get("embedding_model") != primary_model or not r.get("embedding_json"):
            continue
        cid = r["chunk_id"]
        cached = _chunk_vec_cache.get(cid)
        if cached is not None and cached[0] == primary_model:
            vec = cached[1]
        else:
            raw = deserialize_json(r["embedding_json"])
            if not isinstance(raw, list):
                continue
            vec = np.asarray(raw, dtype=np.float32)
            norm = float(np.linalg.norm(vec))
            if norm > 0.0:
                vec = vec / norm
            _chunk_vec_cache[cid] = (primary_model, vec)
        if vec.shape[0] == q_vec.shape[0]:
            cand_ids.append(cid)
            cand_vecs.append(vec)

    if not cand_vecs:
        return {}, None
    mat = np.vstack(cand_vecs)
    sims = mat @ q_vec
    return {cand_ids[i]: float(sims[i]) for i in range(len(cand_ids)) if sims[i] > 0.0}, primary_model


def retrieve_chunks(
    query: str,
    top_k: int | None = None,
    model_filter: list[str] | None = None,
    user_id: str | None = None,
    use_dense: bool = True,
) -> list[RetrievedChunk]:
    """Retrieve ranked chunks using hybrid Dense + TF-IDF + FTS5 BM25 with Reciprocal Rank Fusion."""
    k = top_k or settings.RETRIEVAL_TOP_K
    rows = _load_indexed_rows(model_filter=model_filter, user_id=user_id)
    if not rows:
        return []

    by_id = {r["chunk_id"]: r for r in rows}
    valid_ids = set(by_id.keys())
    t_cache_key = (_CACHE_VERSION, user_id or "", tuple(sorted(m.lower() for m in (model_filter or []))), len(rows))

    dense_map, dense_model = (_dense_scores(query, rows) if use_dense else ({}, None))
    tfidf_map = _tfidf_scores(query, rows, cache_key=t_cache_key)
    bm25_map = _bm25_scores(query, valid_ids)

    # Reciprocal Rank Fusion across active rankers
    rrf_k = 60.0
    rrf_scores: dict[str, float] = {cid: 0.0 for cid in valid_ids}

    def add_rrf(score_map: dict[str, float], weight: float) -> None:
        ranked = sorted(score_map.items(), key=lambda x: x[1], reverse=True)
        for rank_idx, (cid, val) in enumerate(ranked):
            if val <= 0:
                continue
            rrf_scores[cid] += weight * (1.0 / (rrf_k + rank_idx + 1))

    if dense_map:
        add_rrf(dense_map, weight=1.5)
    add_rrf(tfidf_map, weight=1.1)
    add_rrf(bm25_map, weight=1.2)

    # Blend normalized lexical/semantic magnitude so irrelevant queries still get low scores
    results: list[RetrievedChunk] = []
    max_possible_rrf = (1.5 if dense_map else 0.0) / (rrf_k + 1) + 1.1 / (rrf_k + 1) + 1.2 / (rrf_k + 1)

    for cid, rrf_val in rrf_scores.items():
        d_s = dense_map.get(cid, 0.0)
        t_s = tfidf_map.get(cid, 0.0)
        b_s = bm25_map.get(cid, 0.0)
        raw_strength = max(d_s, t_s, 0.55 * b_s)
        if raw_strength <= 0.01 and rrf_val <= 0:
            continue

        norm_rrf = rrf_val / max_possible_rrf if max_possible_rrf else 0.0
        combined = round(min(1.0, 0.55 * raw_strength + 0.45 * norm_rrf), 4)

        methods = []
        if d_s > 0 and dense_model:
            methods.append("vector")
        if t_s > 0:
            methods.append("tfidf")
        if b_s > 0:
            methods.append("bm25")
        method_label = "+".join(methods) or "lexical"

        r = by_id[cid]
        results.append(
            RetrievedChunk(
                chunk_id=cid,
                document_id=r["document_id"],
                file_name=r["file_name"],
                vehicle_model=r["vehicle_model"],
                page_number=int(r["page_number"]),
                section_title=r["section_title"] or f"Page {r['page_number']}",
                content=r["content"],
                score=combined,
                retrieval_method=method_label,
                source_type=r["source_type"],
                source_url=r["source_url"],
            )
        )

    results.sort(key=lambda c: c.score, reverse=True)
    return results[:k]


def retrieve_multi_model(
    query: str,
    models: list[str],
    per_model_k: int = 5,
    total_k: int = 12,
    user_id: str | None = None,
    use_dense: bool = False,
) -> list[RetrievedChunk]:
    """Balanced retrieval ensuring every requested model contributes relevant brochure evidence."""
    if not models:
        return retrieve_chunks(query, top_k=total_k, user_id=user_id, use_dense=use_dense)

    collected: dict[str, RetrievedChunk] = {}
    for model in models:
        hits = retrieve_chunks(query, top_k=per_model_k, model_filter=[model], user_id=user_id, use_dense=use_dense)
        for h in hits:
            existing = collected.get(h.chunk_id)
            if not existing or h.score > existing.score:
                collected[h.chunk_id] = h

    if len(collected) < total_k:
        for h in retrieve_chunks(query, top_k=total_k, user_id=user_id, use_dense=False):
            collected.setdefault(h.chunk_id, h)

    ranked = sorted(collected.values(), key=lambda c: c.score, reverse=True)
    return ranked[:total_k]


def get_index_stats(user_id: str | None = None) -> dict[str, Any]:
    with db_session() as conn:
        if user_id:
            doc_count = conn.execute(
                "SELECT COUNT(*) FROM documents WHERE processing_status = 'indexed' AND (is_public = 1 OR owner_id = ?)",
                (user_id,),
            ).fetchone()[0]
            chunk_count = conn.execute(
                """
                SELECT COUNT(*) FROM document_chunks c
                JOIN documents d ON d.id = c.document_id
                WHERE d.processing_status = 'indexed' AND (d.is_public = 1 OR d.owner_id = ?)
                """,
                (user_id,),
            ).fetchone()[0]
            models = [
                r[0]
                for r in conn.execute(
                    """
                    SELECT DISTINCT vehicle_model FROM documents
                    WHERE processing_status = 'indexed' AND (is_public = 1 OR owner_id = ?)
                    ORDER BY vehicle_model ASC
                    """,
                    (user_id,),
                ).fetchall()
            ]
        else:
            doc_count = conn.execute(
                "SELECT COUNT(*) FROM documents WHERE processing_status = 'indexed'"
            ).fetchone()[0]
            chunk_count = conn.execute(
                """
                SELECT COUNT(*) FROM document_chunks c
                JOIN documents d ON d.id = c.document_id
                WHERE d.processing_status = 'indexed'
                """
            ).fetchone()[0]
            models = [
                r[0]
                for r in conn.execute(
                    """
                    SELECT DISTINCT vehicle_model FROM documents
                    WHERE processing_status = 'indexed'
                    ORDER BY vehicle_model ASC
                    """
                ).fetchall()
            ]
    return {
        "indexed_documents": int(doc_count),
        "total_chunks": int(chunk_count),
        "models_available": models,
    }


def make_excerpt(text: str, max_len: int = 340) -> str:
    clean = re.sub(r"\s+", " ", text).strip()
    if len(clean) <= max_len:
        return clean
    return clean[:max_len].rsplit(" ", 1)[0] + "..."


def has_keyword_overlap(query: str, chunks: list[RetrievedChunk]) -> float:
    """Measure how many meaningful query keywords appear in retrieved chunks."""
    terms = _extract_fts_terms(query)
    if not terms:
        return 1.0 if chunks else 0.0
    if not chunks:
        return 0.0
    haystack = " ".join(f"{c.vehicle_model} {c.section_title} {c.content}" for c in chunks).lower()
    hits = sum(1 for t in terms if t in haystack)
    return hits / len(terms)
