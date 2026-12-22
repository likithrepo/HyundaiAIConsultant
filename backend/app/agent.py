"""Hyundai Automotive Consultant AI Agent with strict brochure grounding and citations."""

from __future__ import annotations

import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from .config import settings
from .guardrails import (
    GREETING_RESPONSE,
    _has_hyundai_signal,
    check_automotive_guardrail,
    normalize_automotive_typos,
)
from .pdf_processor import KNOWN_HYUNDAI_MODELS
from .prompts import BASE_SYSTEM_PROMPT, build_consultant_prompt
from .rag_engine import (
    RetrievedChunk,
    _get_genai_client,
    get_index_stats,
    has_keyword_overlap,
    make_excerpt,
    retrieve_chunks,
    retrieve_multi_model,
)
from .web_search import format_web_context, search_web_snippets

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

WEB_FALLBACK_SYSTEM_INSTRUCTION = """You are Hyundai Assistant, a friendly, natural showroom advisor dedicated strictly to **Hyundai passenger cars**.

STRICT DOMAIN RULE (HYUNDAI CARS ONLY — NEVER VIOLATE):
- ONLY answer questions, comparisons, specifications, and recommendations about **Hyundai passenger cars**.
- Do NOT answer questions about other car brands (Kia, Tata, Mahindra, Maruti, Toyota, Honda, BMW, Tesla, etc.), Hyundai vs another brand, non-4-wheelers (bikes, scooters, buses, trucks, excavators, trains, flights), or non-automotive topics.
- If the question is NOT about Hyundai cars, politely reply in one warm sentence:
  "I'm here specifically to help with Hyundai cars. Please feel free to ask me about any Hyundai model, its features, budget options, or comparisons!"

Use <web_search_results>, <brochure_context>, and general Hyundai knowledge to give a warm, natural, conversational answer — never mention AI, Gemini, LLMs, prompts, brochures, or RAG.

MANDATORY RULES:
1. **NEVER include inline source tags (`[S1]`, `[S2]`, `[W1]`), page numbers (`(Page 11)`), URLs, or source lists.** Write purely in clean, natural human language.
2. Never fabricate exact current on-road prices; give helpful approximate ranges/guidance and naturally mention confirming exact pricing with a local Hyundai dealer.
3. Do NOT output HTML tags such as <br> inside Markdown tables — use clean separate rows per attribute.
4. Write in natural, friendly language that reads like a real Hyundai showroom advisor.
"""

def _strip_source_markers(text: str) -> str:
    """Remove inline citation tags, page markers, and source blocks so replies read naturally."""
    if not text:
        return ""
    cleaned = text
    # Strip legacy "Not from uploaded brochure" callouts & "Compiled directly from..." footers
    cleaned = re.sub(
        r"^\s*>\s*\*\*Not from uploaded brochure:\*\*[^\n]*\n*",
        "",
        cleaned,
        flags=re.IGNORECASE | re.MULTILINE,
    )
    cleaned = re.sub(
        r"\n*>\s*\*?Compiled directly from[^\n]*\*?\s*$",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    # Strip trailing Web Sources / Sources sections
    cleaned = re.sub(
        r"\n+(?:#{1,4}\s*|\*\*)?(?:Web\s+)?Sources?(?:\s+References?)?(?:\*\*)?\s*:?\s*\n(?:\s*[-*\d.].*(?:\n|$))+",
        "\n",
        cleaned,
        flags=re.IGNORECASE,
    )
    # Strip inline [S1], [W2], (Page 11), (p. 11) markers
    cleaned = re.sub(r"\s*\[(?:S|W)\d+\]", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*\((?:Page|Pg\.?|p\.?)\s*\d+(?:\s*[-–]\s*\d+)?\)", "", cleaned, flags=re.IGNORECASE)
    # Replace robotic legacy headings
    cleaned = re.sub(
        r"^#{1,4}\s*Hyundai Brochure Consultant Response\s*\n*",
        "",
        cleaned,
        flags=re.IGNORECASE | re.MULTILINE,
    )
    # Collapse excessive blank lines & trailing spaces
    cleaned = re.sub(r"[ \t]+\n", "\n", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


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
    """Clean, natural conversational fallback when the cloud model is temporarily unavailable."""
    q_low = query.lower()

    # Smart budget-based recommendation reply (e.g. "best car under 10 lakh")
    budget_match = re.search(r"(?:under|below|around|within|budget(?:\s+of)?)\s*(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)?", q_low)
    if budget_match and ("lakh" in q_low or "lac" in q_low or intent == "recommendation"):
        cap = float(budget_match.group(1))
        if cap <= 8:
            return (
                f"If you're shopping around **₹{cap:g} lakh**, Hyundai has two really practical picks worth checking out:\n\n"
                "- **Grand i10 Nios** — Easy to drive in traffic, comfortable cabin, and great for daily city commutes.\n"
                "- **Aura** — A compact sedan if you prefer a larger boot and comfortable rear seating.\n\n"
                "Exact on-road prices depend on your city and trim, so it's best to confirm current pricing with your local Hyundai dealer. "
                "Are you leaning more toward a hatchback, a compact sedan, or extra features like CNG?"
            )
        if cap <= 12:
            return (
                f"Under **₹{cap:g} lakh**, Hyundai gives you a great mix of hatchbacks, sedans, and compact SUVs depending on what matters most to you:\n\n"
                "- **Hyundai Exter** — A smart micro-SUV with a tall driving position, strong safety equipment, and solid city practicality.\n"
                "- **Hyundai i20** — A great choice if you want a spacious, stylish premium hatchback with smooth ride quality and modern tech.\n"
                "- **Hyundai Venue** — Worth stretching to for its compact SUV stance and higher ground clearance (entry trims usually start near this mark).\n"
                "- **Hyundai Grand i10 Nios & Aura** — Ideal if you want higher trims, AMT automatic, or CNG options comfortably within budget.\n\n"
                "Since on-road prices vary by city and variant, I'd recommend checking exact quotes with your nearest Hyundai showroom. "
                "Do you drive mostly in the city or on highways, and would you prefer manual, automatic, or CNG?"
            )
        return (
            f"With a budget up to **₹{cap:g} lakh**, you open up almost the entire core Hyundai lineup:\n\n"
            "- **Hyundai Creta** — A well-rounded 5-seater mid-size SUV with plenty of space, comfort, and strong feature options.\n"
            "- **Hyundai Verna** — A standout sedan if you enjoy refined highway performance and generous rear legroom.\n"
            "- **Hyundai Alcazar** — Worth looking at if you need 6 or 7 seats for family trips.\n"
            "- **Hyundai Venue / Venue N Line** — Great if you prefer a compact SUV that's easier to park in the city.\n\n"
            "Exact on-road prices vary by city and powertrain, so double-check the latest quote with a local Hyundai dealer. "
            "Are you looking for a 5-seater, a 6/7-seater, or an EV?"
        )

    if not chunks or low_support:
        available = get_index_stats()["models_available"]
        avail_str = ", ".join(available) if available else "the Hyundai lineup"
        if missing_models:
            return (
                f"I don't have full details for the **Hyundai {', '.join(missing_models)}** right now. "
                f"I can help you explore {avail_str} — or feel free to tell me what you're looking for "
                "(like budget, seating, or body style) and I'll suggest the closest Hyundai fit!"
            )
        return (
            "I couldn't pull up a confident answer for that specific detail right now. "
            f"Feel free to ask me about {avail_str} — like engine options, safety features, "
            "seating space, or comparing two Hyundai models — and I'll be glad to help!"
        )

    parts: list[str] = []
    if len(target_models) >= 2:
        present_models = [m for m in target_models if any(c.vehicle_model == m for c in chunks)]
        if len(present_models) >= 2:
            table = _build_extractive_comparison_table(present_models, chunks)
            if table:
                parts.append(
                    f"Here's a quick side-by-side look at the **Hyundai {present_models[0]}** "
                    f"and **Hyundai {present_models[1]}**:\n"
                )
                parts.append(table)
                parts.append(
                    "\nLet me know if you'd like help choosing between them based on your daily driving, "
                    "seating needs, or features you care about most!"
                )
                return "\n".join(parts).strip()

    # Single-model or general clean conversational summary (no raw PDF table dumps or [S#] tags!)
    model_names = list(dict.fromkeys(c.vehicle_model for c in chunks if _has_hyundai_signal(c.vehicle_model)))
    primary = model_names[0] if model_names else "Hyundai"
    clean_bullets: list[str] = []
    seen_txt: set[str] = set()
    for ch in chunks:
        if ch.vehicle_model != primary:
            continue
        for ln in _extract_key_lines(ch, max_lines=4):
            # Skip noisy matrix rows (lots of dashes or isolated "S S S" markers)
            if re.search(r"(?:\s-\s){2,}|\bS\s+S\s+S\b|\bHX\s+\d+\s+HX\b", ln):
                continue
            compact = re.sub(r"\s+", " ", ln).strip()
            if len(compact) < 18 or len(compact) > 220 or compact.lower() in seen_txt:
                continue
            seen_txt.add(compact.lower())
            clean_bullets.append(compact)
            if len(clean_bullets) >= 5:
                break
        if len(clean_bullets) >= 5:
            break

    if clean_bullets:
        parts.append(f"Here are the key highlights for the **Hyundai {primary}**:\n")
        for b in clean_bullets:
            parts.append(f"- {b}")
        parts.append(
            "\nAsk me if you'd like to compare it with another Hyundai model or dive into specific trims, safety, or space!"
        )
        return "\n".join(parts).strip()

    return (
        f"The **Hyundai {primary}** is a strong option in its segment. "
        "Let me know what you'd like to check — like engine options, safety features, cabin space, "
        "or how it compares with another Hyundai model!"
    )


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

    # Normalize typos (e.g. "best care under 10 lakh" -> "best car under 10 lakh") for intent & retrieval
    normalized_query = normalize_automotive_typos(query)

    mentioned_models = detect_mentioned_models(normalized_query)
    if model_filter:
        requested_models = list(dict.fromkeys(model_filter))
    else:
        requested_models = mentioned_models

    intent = detect_intent(normalized_query, requested_models)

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

    sub_queries = decompose_query(normalized_query, present_models or requested_models, intent)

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
            normalized_query, top_k=effective_k, model_filter=present_models, user_id=user_id, use_dense=False
        )
    elif model_filter or (missing_models and not present_models):
        # Skip brochure lookup when explicit Hyundai model is not in the indexed brochures
        chunks = []
    else:
        # Retrieve only against indexed Hyundai brochures
        raw_chunks = retrieve_chunks(normalized_query, top_k=effective_k, user_id=user_id, use_dense=False)
        chunks = [c for c in raw_chunks if _has_hyundai_signal(c.vehicle_model)]

    # Check support strictly
    top_score = chunks[0].score if chunks else 0.0
    overlap = has_keyword_overlap(normalized_query, chunks)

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
        query=normalized_query,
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
                    f"<customer_question>\n{normalized_query}\n</customer_question>\n\n"
                    f"<brochure_context>\n{context_block}\n</brochure_context>\n\n"
                    "Answer warmly and naturally like a Hyundai showroom advisor. "
                    "Do NOT include any source tags, page numbers, filenames, or URLs."
                )
                raw_ans, provider_used = _generate_with_gemini(
                    web_prompt,
                    system_instruction=WEB_FALLBACK_SYSTEM_INSTRUCTION,
                    use_native_google_search=True,
                )
                if raw_ans:
                    answer = raw_ans
                    used_web_fallback = True

            if not answer:
                # Fast open-web search snippets fed to Gemini (works on Free Tier with zero 429 search-tool quota)
                search_query = normalized_query if "hyundai" in normalized_query.lower() else f"Hyundai {normalized_query}"
                web_results = search_web_snippets(search_query, max_results=6)
                web_context = format_web_context(web_results)
                web_prompt = (
                    f"{conv_history_text}"
                    f"<customer_question>\n{normalized_query}\n</customer_question>\n\n"
                    f"<brochure_context>\n{context_block}\n</brochure_context>\n\n"
                    f"<web_search_results>\n{web_context}\n</web_search_results>\n\n"
                    "Answer warmly and naturally like a real Hyundai showroom advisor. "
                    "Do NOT include any inline source tags ([S1], [W1]), page numbers, filenames, URLs, or source lists."
                )
                raw_ans, provider_used = _generate_with_gemini(
                    web_prompt,
                    system_instruction=WEB_FALLBACK_SYSTEM_INSTRUCTION,
                )
                if raw_ans:
                    answer = raw_ans
                    provider_used = f"{provider_used}+web_search" if web_results else f"{provider_used}+general_knowledge"
                    used_web_fallback = True
        else:
            answer, provider_used = _generate_with_gemini(prompt)

    if not answer:
        answer = _generate_extractive_answer(
            query=normalized_query,
            intent=intent,
            target_models=present_models or requested_models,
            missing_models=missing_models,
            chunks=chunks if not only_missing_models else [],
            low_support=low_support,
        )
        provider_used = "extractive:local-rag"

    # Strip any accidental citation markers, page numbers, or source blocks so chat feels 100% natural
    answer = _strip_source_markers(answer)

    # Layer 3 defense in depth: if Gemini still triggered a cars-only domain refusal, return clean off_topic metadata
    if answer and (
        "i'm here specifically to help with hyundai cars" in answer.lower()
        or "i can only reply about **hyundai 4-wheeler cars**" in answer.lower()
        or "i can only reply about hyundai 4-wheeler cars" in answer.lower()
        or "i can only help with hyundai passenger cars" in answer.lower()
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
