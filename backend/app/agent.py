"""Hyundai Automotive Consultant AI Agent with strict brochure grounding and citations."""

from __future__ import annotations

import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from .config import settings
from .guardrails import GREETING_RESPONSE, _has_hyundai_signal, check_automotive_guardrail
from .pdf_processor import KNOWN_HYUNDAI_MODELS
from .prompts import BASE_SYSTEM_PROMPT, UNSUPPORTED_REFUSAL_TEXT, build_consultant_prompt
from .rag_engine import (
    RetrievedChunk,
    _get_genai_client,
    get_index_stats,
    has_keyword_overlap,
    make_excerpt,
    retrieve_chunks,
    retrieve_multi_model,
)
from .web_search import format_web_context, format_web_sources_markdown, search_web_snippets

logger = logging.getLogger(__name__)

# Keywords indicating unsupported/out-of-scope details unless literally present in brochure text
_OUT_OF_SCOPE_PATTERNS = [
    re.compile(r"\bon[- ]?road price\b|\bex[- ]?showroom\b|\bprice\b|\bemi\b|\bloan\b|\bdiscount\b", re.IGNORECASE),
    re.compile(r"\btowing capacity\b|\b0[- ]?100\b|\btop speed\b|\bglobal ncap\b|\bncap\b|\bcrash test\b", re.IGNORECASE),
    re.compile(r"\bmileage\b|\barai\b|\bfuel economy\b|\bkmpl\b|\bkm/l\b", re.IGNORECASE),
    re.compile(r"\bwaiting period\b|\bservice cost\b|\bmaintenance cost\b|\bwaranty\b|\bwarranty\b", re.IGNORECASE),
    re.compile(r"\bv8\b|\bv12\b|\bhybrid\b|\bfuel cell\b|\bhydrogen\b|\brocket\b|\bflying\b|\b203[0-9]\b", re.IGNORECASE),
]

SYSTEM_INSTRUCTION = BASE_SYSTEM_PROMPT


def decompose_query(query: str, models: list[str], intent: str) -> list[str]:
    """Decompose complex multi-model or multi-category questions into targeted sub-queries."""
    q_low = query.lower()
    categories = [
        label
        for label, words in (
            ("engine specifications", ("engine", "power", "torque", "transmission", "performance")),
            ("safety features", ("safety", "airbag", "adas", "esc", "brake")),
            ("comfort features", ("comfort", "seat", "sunroof", "climate", "ventilated", "space")),
            ("technology", ("tech", "infotainment", "screen", "bose", "bluelink", "camera")),
            ("dimensions and boot space", ("dimension", "length", "wheelbase", "boot", "tank", "seating")),
            ("variants and trims", ("variant", "trim", "executive", "prestige", "platinum", "signature", "asta", "sportz", "sx")),
        )
        if any(w in q_low for w in words)
    ]
    if not categories and intent in ("comparison", "recommendation"):
        categories = ["engine specifications", "safety features", "comfort features", "technology", "dimensions and boot space"]
    sub_queries: list[str] = []
    if models and categories:
        for m in models:
            for c in categories[:4]:
                sub_queries.append(f"Hyundai {m} {c}")
    return sub_queries[:8]


def detect_intent(query: str, mentioned_models: list[str]) -> str:
    q = query.lower()
    if any(w in q for w in ("recommend", "which should i", "best for", "choose between", "suitable", "suggest", "should i buy", "better for me", "family", "city driving", "budget")):
        return "recommendation"
    if len(mentioned_models) >= 2 or any(w in q for w in (" vs ", " versus ", "compare", "comparison", "difference between")):
        if len(mentioned_models) == 1 and "variant" in q:
            return "variant_comparison"
        return "comparison"
    if any(w in q for w in ("variant", "trim", "executive", "prestige", "platinum", "signature", "era", "magna", "sportz", "asta", "sx(o)", "sx ")):
        return "variant_comparison"
    if any(w in q for w in ("feature", "highlight", "offer", "safety", "comfort", "technology", "interior", "exterior")):
        return "feature_list"
    if any(w in q for w in ("spec", "engine", "power", "torque", "dimension", "wheelbase", "boot", "tank", "transmission", "tyre", "displacement")):
        return "specification"
    return "general"


def detect_mentioned_models(query: str) -> list[str]:
    found: list[str] = []
    remaining = query
    for canonical, pattern in KNOWN_HYUNDAI_MODELS:
        if pattern.search(remaining) and canonical not in found:
            found.append(canonical)
            remaining = pattern.sub(" ", remaining)
    return found


def _build_citations(chunks: list[RetrievedChunk]) -> list[dict[str, Any]]:
    citations: list[dict[str, Any]] = []
    for idx, ch in enumerate(chunks, start=1):
        citations.append(
            {
                "chunk_id": ch.chunk_id,
                "document_id": ch.document_id,
                "file_name": ch.file_name,
                "vehicle_model": ch.vehicle_model,
                "page_number": ch.page_number,
                "section_title": ch.section_title,
                "excerpt": make_excerpt(ch.content),
                "score": ch.score,
                "retrieval_method": ch.retrieval_method,
                "source_type": ch.source_type,
                "source_url": ch.source_url,
                "ref": f"S{idx}",
            }
        )
    return citations


def _format_context_block(chunks: list[RetrievedChunk]) -> str:
    blocks = []
    for idx, ch in enumerate(chunks, start=1):
        blocks.append(
            f"[S{idx}] Document: {ch.file_name} | Vehicle Model: {ch.vehicle_model} | "
            f"Page: {ch.page_number} | Section: {ch.section_title} | Relevance: {ch.score:.2f}\n"
            f"{ch.content}"
        )
    return "\n\n---\n\n".join(blocks)


_model_cooldown_until: dict[str, float] = {}

WEB_FALLBACK_SYSTEM_INSTRUCTION = """You are Hyundai Assistant, a friendly, natural showroom advisor dedicated strictly to **Hyundai 4-wheeler passenger cars**.

STRICT DOMAIN RULE (HYUNDAI 4-WHEELER CARS ONLY — NEVER VIOLATE):
- ONLY answer questions, comparisons, specifications, and recommendations about **Hyundai 4-wheeler passenger cars**.
- Do NOT answer questions about other car brands (Kia, Tata, Mahindra, Maruti, Toyota, Honda, BMW, Tesla, etc.), Hyundai vs another brand, non-4-wheelers (bikes, scooters, buses, trucks, excavators, trains, flights), or non-automotive topics.
- If the question is NOT strictly about Hyundai 4-wheeler cars, politely refuse with:
  "I can only reply about Hyundai 4-wheeler cars. Please ask questions, comparisons, or specifications about Hyundai cars only."
  Do NOT answer off-topic or non-Hyundai requests.

The user's Hyundai car question could not be fully answered from the currently available brochures.
Use <web_search_results> (and any partial <brochure_context> if present, plus general Hyundai knowledge if web results are empty) to give a warm, natural, conversational answer — never mention AI, Gemini, LLMs, prompts, or RAG.

MANDATORY RULES:
1. Explicitly clarify which details are NOT from the uploaded brochures (cite web results as [W1], [W2] and brochure facts as [S1], [S2]).
2. NEVER fabricate fake [S#] PDF citations or fake exact on-road prices.
3. Do NOT output HTML tags such as <br> inside Markdown tables — use clean separate rows per attribute.
4. Write in natural, friendly language that reads like a helpful Hyundai specialist.
"""

WEB_FALLBACK_NOTICE = (
    "> **Not from uploaded brochure:** The available Hyundai brochures did not cover this detail, "
    "so the answer below includes general web information. "
    "Please verify live pricing and offers with an official Hyundai dealer.\n\n"
)


def _generate_with_gemini(
    prompt: str,
    system_instruction: str = SYSTEM_INSTRUCTION,
    use_native_google_search: bool = False,
) -> tuple[str | None, str | None]:
    if not settings.GEMINI_API_KEY:
        return None, None
    # Prioritize fast Flash-Lite models first (5x-10x lower latency than heavy models),
    # with an automatic 120s cooldown circuit-breaker if any model fails or stalls.
    candidates = list(
        dict.fromkeys([settings.GEMINI_CHAT_MODEL, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"])
    )
    client = _get_genai_client()
    if client is None:
        return None, None

    now = time.monotonic()
    for model_name in candidates:
        if _model_cooldown_until.get(model_name, 0.0) > now:
            continue
        try:
            kwargs: dict[str, Any] = {
                "model": model_name,
                "system_instruction": system_instruction,
                "input": prompt,
            }
            if use_native_google_search:
                kwargs["tools"] = [{"type": "google_search"}]
            interaction = client.interactions.create(**kwargs)
            text = interaction.output_text
            if text and text.strip():
                suffix = "+google_search" if use_native_google_search else ""
                return text.strip(), f"gemini:{model_name}{suffix}"
        except Exception as exc:
            _model_cooldown_until[model_name] = time.monotonic() + 120.0
            logger.warning("Gemini model %s unavailable (%s); cooling down 120s.", model_name, exc)
    return None, None


def _extract_key_lines(chunk: RetrievedChunk, max_lines: int = 8) -> list[str]:
    """Group soft-wrapped PDF lines back into clean bullet sentences."""
    raw_lines = [ln.strip(" -•*\t") for ln in chunk.content.splitlines() if ln.strip()]
    merged: list[str] = []
    for ln in raw_lines:
        if ln.lower() == chunk.section_title.lower():
            continue
        if "verified reference sheet page " in ln.lower():
            continue
        # Start a new bullet on sentences containing key:value labels or after terminal punctuation
        starts_new = (
            not merged
            or bool(re.match(r"^[A-Z][A-Za-z0-9 &/\-\(\)]{2,40}:", ln))
            or bool(re.match(r"^1\.\d[Ll]\b", ln))
            or merged[-1].endswith((".", "!", "?"))
        )
        if starts_new:
            merged.append(ln)
        else:
            merged[-1] = f"{merged[-1]} {ln}"
    return merged[:max_lines]


def _extract_spec_value(text: str, patterns: list[str]) -> str | None:
    # Collapse PDF soft line wraps into single spaces while preserving pipe delimiters
    normalized = re.sub(r"\s+", " ", text).strip()
    for pat in patterns:
        m = re.search(pat, normalized, re.IGNORECASE)
        if m:
            val = m.group(1).strip(" .|;:-")
            # Stop cleanly before the next labeled segment if pipe didn't catch it
            val = re.split(r"\s+\|\s+", val)[0].strip(" .")
            if val:
                return val
    return None


def _build_extractive_comparison_table(
    models: list[str], chunks: list[RetrievedChunk]
) -> str:
    """Build a strictly grounded Markdown table directly parsed from retrieved chunk text."""
    by_model: dict[str, str] = {}
    for ch in chunks:
        by_model.setdefault(ch.vehicle_model, "")
        by_model[ch.vehicle_model] += "\n" + ch.content

    specs = [
        ("Engine Options", [r"(1\.\d[Ll]\s+(?:Turbo GDi|MPi|U2 CRDi|Kappa)[^:|]+?)(?=\s*:)"]),
        ("Displacement", [r"Displacement\s*:\s*([^|]+?)(?=\s*(?:\||Max|Emission|Trans|$))"]),
        ("Max Power", [r"Max\.?\s*Power\s*:\s*([^|]+?)(?=\s*(?:\||Max\.?\s*Torque|$))"]),
        ("Max Torque", [r"Max\.?\s*Torque\s*:\s*([^|]+?)(?=\s*(?:\||Trans|$))"]),
        ("Transmissions", [r"\bTransmissions?\s*:\s*([^|.]+?)(?=\s*(?:\||\.|Driveline|Fuel|$))"]),
        ("Length", [r"Overall Length\s*:\s*([^|.]+?)(?=\s*(?:\||\.|Overall Width|$))"]),
        ("Width", [r"Overall Width\s*:\s*([^|.]+?)(?=\s*(?:\||\.|Overall Height|$))"]),
        ("Height", [r"Overall Height\s*:\s*([^|.]+?)(?=\s*(?:\||\.|Wheelbase|$))"]),
        ("Wheelbase", [r"Wheelbase\s*:\s*([^|.]+?)(?=\s*(?:\||\.|Seating|Fuel|$))"]),
        ("Seating Capacity", [r"Seating(?: Capacity| Layouts?)\s*:\s*([^|.]+?)(?=\s*(?:\||\.|Boot|Fuel|Wheels|$))"]),
        ("Boot Space", [r"Boot\s*(?:Space|Capacity)\s*:\s*([^|.]+?)(?=\s*(?:\||\.|Fuel|$))"]),
        ("Fuel Tank", [r"Fuel Tank(?: Capacity)?\s*:\s*([^|.]+?)(?=\s*(?:\||\.|CNG|Seating|$))"]),
        ("Standard Safety", [r"Standard Safety(?: Across Variants)?\s*:\s*([^|.]+?)(?=\s*\.|\s*(?:Advanced|Higher|Reference)|$)"]),
        ("Variants Lineup", [r"(?:Variants Lineup|(?<!Across )(?<!across )\bVariants)\s*:\s*([^|.]+?)(?=\s*\.|\s*(?:Executive \(|Note:|Reference)|$)"]),
    ]

    header = "| Attribute | " + " | ".join(models) + " |"
    sep = "| --- | " + " | ".join("---" for _ in models) + " |"
    rows = [header, sep]

    for label, pats in specs:
        vals = []
        any_found = False
        for m in models:
            text = by_model.get(m, "")
            if label == "Engine Options":
                norm = re.sub(r"\s+", " ", text)
                matches = list(dict.fromkeys(
                    re.sub(r"\s*\([^)]*\)", "", hit.group(1)).strip()
                    for hit in re.finditer(pats[0], norm, re.IGNORECASE)
                ))
                val = "; ".join(matches) if matches else None
            else:
                val = _extract_spec_value(text, pats)
            if val:
                any_found = True
                clean = val.replace("|", "/").strip()
                if len(clean) > 130:
                    clean = clean[:127].rsplit(" ", 1)[0] + "..."
                vals.append(clean)
            else:
                vals.append("Not specified in brochure")
        if any_found:
            rows.append(f"| **{label}** | " + " | ".join(vals) + " |")

    if len(rows) == 2:
        return ""
    return "\n".join(rows)


def _generate_extractive_answer(
    query: str,
    intent: str,
    target_models: list[str],
    missing_models: list[str],
    chunks: list[RetrievedChunk],
    low_support: bool,
) -> str:
    """Strictly grounded fallback generator when no LLM API key is active/available."""
    if not chunks or low_support:
        available = get_index_stats()["models_available"]
        avail_str = ", ".join(available) if available else "none uploaded yet"
        missing_note = (
            f" Missing brochure(s): **{', '.join(missing_models)}**."
            if missing_models
            else ""
        )
        return (
            "### Insufficient Brochure Support\n\n"
            f"{UNSUPPORTED_REFUSAL_TEXT}"
            f"{missing_note}\n\n"
            f"- **Currently indexed models:** {avail_str}\n"
            "- **Requested question:** " + f"*\"{query}\"*"
        )

    parts: list[str] = []
    if missing_models:
        parts.append(
            f"> **Note:** No uploaded brochure was found for **{', '.join(missing_models)}**. "
            "Only specifications supported by indexed brochures are shown below.\n"
        )

    heading = {
        "comparison": "Brochure-Grounded Vehicle Comparison",
        "variant_comparison": "Brochure-Grounded Variant Breakdown",
        "recommendation": "Brochure-Grounded Consultation & Recommendation",
        "feature_list": "Brochure-Grounded Feature Overview",
        "specification": "Brochure-Grounded Technical Specifications",
    }.get(intent, "Hyundai Brochure Consultant Response")

    parts.append(f"### {heading}\n")

    if len(target_models) >= 2:
        present_models = [m for m in target_models if any(c.vehicle_model == m for c in chunks)]
        if len(present_models) >= 2:
            table = _build_extractive_comparison_table(present_models, chunks)
            if table:
                parts.append(table + "\n")

    grouped: dict[str, list[tuple[int, RetrievedChunk]]] = {}
    for idx, ch in enumerate(chunks, start=1):
        grouped.setdefault(ch.vehicle_model, []).append((idx, ch))

    for model_name, items in grouped.items():
        parts.append(f"#### Hyundai {model_name}")
        shown = 0
        for ref_num, ch in items:
            if shown >= 4:
                break
            lines = _extract_key_lines(ch, max_lines=6)
            if not lines:
                continue
            parts.append(f"**{ch.section_title}** (Page {ch.page_number}) [S{ref_num}]")
            for ln in lines:
                parts.append(f"- {ln}")
            parts.append("")
            shown += 1

    if intent == "recommendation":
        parts.append("#### Consultative Guidance")
        parts.append(
            "Match your priorities—such as passenger capacity, fuel/transmission preference, boot space, and safety/comfort features—against the cited brochure attributes above. "
            "*(Note: Local on-road pricing, dealer offers, and real-world fuel economy are not included unless present in an uploaded brochure.)*"
        )

    parts.append(
        "\n> *Compiled directly from the verified Hyundai brochures in your library.*"
    )
    return "\n".join(parts).strip()


def run_consultant_agent(
    query: str,
    history: list[dict[str, str]] | None = None,
    model_filter: list[str] | None = None,
    top_k: int | None = None,
    user_id: str | None = None,
) -> dict[str, Any]:
    """
    Execute the end-to-end Hyundai RAG Consultant workflow:
    1. Detect customer intent and referenced Hyundai models
    2. Retrieve relevant brochure chunks across one or multiple models
    3. Evaluate grounding / brochure support level
    4. Generate structured, cited answer (Gemini / strict extractive fallback)
    """
    history = history or []

    # Layer 1 + Layer 2: Strict 3-layer cars-only guardrail (runs BEFORE retrieval, web search, or generation)
    guard_client = _get_genai_client if settings.active_chat_provider() == "gemini" else None
    guard = check_automotive_guardrail(query=query, history=history, get_client=guard_client)
    if not guard.allowed:
        return {
            "answer": guard.refusal_message or (
                "I can only reply about cars. Please ask me a question about cars, "
                "specifications, comparisons, EVs, maintenance, or uploaded car brochures."
            ),
            "citations": [],
            "metadata": {
                "intent": "off_topic",
                "provider": f"guardrail:{guard.layer}",
                "grounded": False,
                "support_status": "unsupported",
                "source_origin": "domain_guard",
                "guardrail": guard.to_metadata(),
                "web_sources": [],
                "models_queried": [],
                "models_present": [],
                "models_missing": [],
                "top_score": 0.0,
                "keyword_overlap": 0.0,
                "oos_detected": False,
                "chunks_retrieved": 0,
                "sub_queries": [],
            },
        }
    if guard.category == "greeting":
        return {
            "answer": GREETING_RESPONSE,
            "citations": [],
            "metadata": {
                "intent": "greeting",
                "provider": "guardrail:deterministic",
                "grounded": True,
                "support_status": "supported",
                "source_origin": "domain_guard",
                "guardrail": guard.to_metadata(),
                "web_sources": [],
                "models_queried": [],
                "models_present": [],
                "models_missing": [],
                "top_score": 1.0,
                "keyword_overlap": 1.0,
                "oos_detected": False,
                "chunks_retrieved": 0,
                "sub_queries": [],
            },
        }

    stats = get_index_stats(user_id=user_id)
    available_models = stats["models_available"]
    available_lower = {m.lower(): m for m in available_models}

    mentioned_models = detect_mentioned_models(query)
    if model_filter:
        requested_models = list(dict.fromkeys(model_filter))
    else:
        requested_models = mentioned_models

    intent = detect_intent(query, requested_models)

    present_models: list[str] = []
    missing_models: list[str] = []
    for m in requested_models:
        if m.lower() in available_lower:
            present_models.append(available_lower[m.lower()])
        else:
            missing_models.append(m)

    # No documents indexed at all
    if stats["indexed_documents"] == 0:
        return {
            "answer": (
                "### No Hyundai Brochures Indexed Yet\n\n"
                "Please upload at least one Hyundai PDF brochure in the **Brochure Library** tab. "
                "Once processed and indexed, I can answer specification questions, compare models/variants, "
                "and recommend the right Hyundai vehicle strictly from those documents."
            ),
            "citations": [],
            "metadata": {
                "intent": intent,
                "provider": "system",
                "grounded": False,
                "support_status": "no_documents",
                "models_queried": requested_models,
                "models_missing": missing_models,
                "top_score": 0.0,
            },
        }

    sub_queries = decompose_query(query, present_models or requested_models, intent)

    # Retrieve balanced chunks fast: run local cached TF-IDF + FTS5 BM25 concurrently for
    # multi-model comparisons (avoids 6-12 sequential Gemini embed calls costing 40+ seconds!).
    effective_k = min(top_k or settings.RETRIEVAL_TOP_K, 10)
    if len(present_models) >= 2:
        comp_k = max(effective_k, 12)

        def _fetch_model_bucket(model_name: str) -> list[RetrievedChunk]:
            bucket: list[RetrievedChunk] = []
            seen_local: set[str] = set()
            for cat_q in (
                f"{model_name} engine displacement max power torque transmission specifications",
                f"{model_name} dimensions length width height wheelbase boot space seating",
                f"{model_name} variants safety airbags ADAS infotainment comfort",
            ):
                for ex in retrieve_chunks(
                    cat_q, top_k=2, model_filter=[model_name], user_id=user_id, use_dense=False
                ):
                    if ex.chunk_id not in seen_local:
                        seen_local.add(ex.chunk_id)
                        bucket.append(ex)
            return bucket

        with ThreadPoolExecutor(max_workers=min(len(present_models), 4)) as pool:
            per_model_targeted = list(pool.map(_fetch_model_bucket, present_models))

        # Round-robin interleave targeted category chunks per model so neither side crowds out the other
        merged: list[RetrievedChunk] = []
        seen_ids: set[str] = set()
        max_len = max((len(b) for b in per_model_targeted), default=0)
        for idx in range(max_len):
            for b in per_model_targeted:
                if idx < len(b) and b[idx].chunk_id not in seen_ids:
                    seen_ids.add(b[idx].chunk_id)
                    merged.append(b[idx])

        # Fill remaining slots from broad local multi-model retrieval
        if len(merged) < comp_k:
            for bc in retrieve_multi_model(
                query,
                present_models,
                per_model_k=max(4, comp_k // len(present_models) + 1),
                total_k=comp_k,
                user_id=user_id,
                use_dense=False,
            ):
                if bc.chunk_id not in seen_ids:
                    seen_ids.add(bc.chunk_id)
                    merged.append(bc)
        chunks = merged[:comp_k]
    elif len(present_models) == 1:
        # Fast hybrid retrieval using cached TF-IDF + FTS5 BM25 (skipping slow 6s remote query embed)
        chunks = retrieve_chunks(
            query, top_k=effective_k, model_filter=present_models, user_id=user_id, use_dense=False
        )
    elif model_filter or (missing_models and not present_models):
        # Skip brochure lookup when explicit Hyundai model is not in the indexed brochures
        chunks = []
    else:
        # Retrieve only against indexed Hyundai brochures
        raw_chunks = retrieve_chunks(query, top_k=effective_k, user_id=user_id, use_dense=False)
        chunks = [c for c in raw_chunks if _has_hyundai_signal(c.vehicle_model)]

    # Check support strictly
    top_score = chunks[0].score if chunks else 0.0
    overlap = has_keyword_overlap(query, chunks)

    # Detect explicit requests for models not in the database when no matching docs exist
    only_missing_models = bool(missing_models) and not present_models

    # Check if query asks for out-of-scope details not literally present in retrieved text
    chunks_combined = " ".join(c.content for c in chunks).lower()
    oos_hit = False
    for pat in _OUT_OF_SCOPE_PATTERNS:
        m = pat.search(query)
        if m:
            term = m.group(0).lower().strip()
            if term not in chunks_combined:
                oos_hit = True
                break

    low_support = (
        only_missing_models
        or not chunks
        or top_score < settings.MIN_SUPPORT_SCORE
        or (overlap < 0.20 and top_score < 0.35)
    )

    citations = _build_citations(chunks if not only_missing_models else [])

    # Build grounded prompt
    context_block = _format_context_block(chunks) if chunks and not only_missing_models else "NO MATCHING BROCHURE EXCERPTS AVAILABLE."
    missing_clause = (
        f"Missing requested model brochures (NOT in database): {', '.join(missing_models)}.\n"
        if missing_models
        else ""
    )
    conv_history_text = ""
    if history:
        recent = history[-4:]
        conv_history_text = "Recent conversation:\n" + "\n".join(
            f"{t['role'].capitalize()}: {t['content'][:500]}" for t in recent
        ) + "\n\n"

    prompt = build_consultant_prompt(
        intent=intent,
        query=query,
        context_block=context_block,
        available_models=available_models,
        missing_models=missing_models,
        sub_queries=sub_queries,
        oos_hit=oos_hit,
        low_support=low_support,
        history_text=conv_history_text,
    )

    provider_used: str | None = None
    answer: str | None = None
    used_web_fallback = False
    web_results: list[dict[str, str]] = []

    needs_web_fallback = (
        settings.ENABLE_WEB_FALLBACK
        and (only_missing_models or not chunks or low_support or oos_hit)
    )

    # Prefer configured Gemini API when key is active (guardrail already verified cars-only domain)
    active_provider = settings.active_chat_provider()
    if active_provider == "gemini":
        if needs_web_fallback:
            if settings.GEMINI_NATIVE_WEB_SEARCH:
                web_prompt = (
                    f"{conv_history_text}"
                    f"<customer_question>\n{query}\n</customer_question>\n\n"
                    f"<brochure_context>\n{context_block}\n</brochure_context>\n\n"
                    "The uploaded brochures lack sufficient data. Search the web via Google Search "
                    "to answer accurately, clearly marking what is NOT from the uploaded brochures."
                )
                raw_ans, provider_used = _generate_with_gemini(
                    web_prompt,
                    system_instruction=WEB_FALLBACK_SYSTEM_INSTRUCTION,
                    use_native_google_search=True,
                )
                if raw_ans:
                    answer = WEB_FALLBACK_NOTICE + raw_ans
                    used_web_fallback = True

            if not answer:
                # Fast open-web search snippets fed to Gemini (works on Free Tier with zero 429 search-tool quota)
                search_query = query if "hyundai" in query.lower() else f"Hyundai {query}"
                web_results = search_web_snippets(search_query, max_results=6)
                web_context = format_web_context(web_results)
                web_prompt = (
                    f"{conv_history_text}"
                    f"<customer_question>\n{query}\n</customer_question>\n\n"
                    f"<brochure_context>\n{context_block}\n</brochure_context>\n\n"
                    f"<web_search_results>\n{web_context}\n</web_search_results>\n\n"
                    "Answer naturally using the web results (tag [W1], [W2]...) and any partial "
                    "brochure context (tag [S1], [S2]...). If web results are empty, state "
                    "clearly that this is general Hyundai information (not from the uploaded brochure) "
                    "and recommend confirming with an official Hyundai dealer."
                )
                raw_ans, provider_used = _generate_with_gemini(
                    web_prompt,
                    system_instruction=WEB_FALLBACK_SYSTEM_INSTRUCTION,
                )
                if raw_ans:
                    sources_md = format_web_sources_markdown(web_results)
                    notice = (
                        WEB_FALLBACK_NOTICE
                        if web_results
                        else (
                            "> **Not from uploaded brochure:** The available Hyundai brochures did not contain "
                            "this information, so the reply below is based on general Hyundai information "
                            "— please confirm with an official Hyundai dealer.\n\n"
                        )
                    )
                    answer = notice + raw_ans + sources_md
                    provider_used = f"{provider_used}+web_search" if web_results else f"{provider_used}+general_knowledge"
                    used_web_fallback = True
        else:
            answer, provider_used = _generate_with_gemini(prompt)

    if not answer:
        answer = _generate_extractive_answer(
            query=query,
            intent=intent,
            target_models=present_models or requested_models,
            missing_models=missing_models,
            chunks=chunks if not only_missing_models else [],
            low_support=low_support,
        )
        provider_used = "extractive:local-rag"

    # Layer 3 defense in depth: if Gemini still triggered a cars-only domain refusal, return clean off_topic metadata
    if answer and (
        "i can only reply about **hyundai 4-wheeler cars**" in answer.lower()
        or "i can only reply about hyundai 4-wheeler cars" in answer.lower()
        or "i can only reply about cars" in answer.lower()
        or "cars-only automotive ai consultant" in answer.lower()
        or "automotive-only ai assistant" in answer.lower()
    ):
        return {
            "answer": answer,
            "citations": [],
            "metadata": {
                "intent": "off_topic",
                "provider": provider_used,
                "grounded": False,
                "support_status": "unsupported",
                "source_origin": "domain_guard",
                "guardrail": {
                    "status": "blocked",
                    "category": "non_automotive",
                    "layer": "prompt_guard",
                    "reason": "system prompt refusal",
                },
                "web_sources": [],
                "models_queried": requested_models,
                "models_present": present_models,
                "models_missing": missing_models,
                "top_score": round(top_score, 4),
                "keyword_overlap": round(overlap, 3),
                "oos_detected": False,
                "chunks_retrieved": 0,
                "sub_queries": sub_queries,
            },
        }

    # Determine support status badge
    if used_web_fallback:
        support_status = "web_fallback"
    elif only_missing_models or not chunks or (low_support and overlap < 0.25):
        support_status = "unsupported"
    elif missing_models or oos_hit or low_support:
        support_status = "partial"
    else:
        support_status = "supported"

    # Strip internal `ref` key and ONLY return brochure citations / match % for supported Hyundai 4-wheelers
    if support_status == "unsupported" or (used_web_fallback and low_support):
        clean_citations = []
        effective_top_score = 0.0
    else:
        clean_citations = [
            {k: v for k, v in c.items() if k != "ref"}
            for c in citations
            if _has_hyundai_signal(str(c.get("vehicle_model", "")))
        ]
        effective_top_score = round(clean_citations[0]["score"], 4) if clean_citations else 0.0

    show_match_score = bool(clean_citations) and support_status in ("supported", "partial")

    return {
        "answer": answer,
        "citations": clean_citations,
        "metadata": {
            "intent": intent,
            "provider": provider_used,
            "grounded": support_status != "unsupported",
            "support_status": support_status,
            "source_origin": "web" if used_web_fallback else "brochure",
            "guardrail": guard.to_metadata(),
            "show_match_score": show_match_score,
            "web_sources": web_results,
            "models_queried": requested_models,
            "models_present": present_models,
            "models_missing": missing_models,
            "top_score": effective_top_score,
            "keyword_overlap": round(overlap, 3) if clean_citations else 0.0,
            "oos_detected": oos_hit,
            "chunks_retrieved": len(clean_citations),
            "sub_queries": sub_queries,
        },
    }
