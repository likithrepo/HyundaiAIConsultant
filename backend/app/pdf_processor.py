"""PDF extraction, vehicle model detection, and structure-aware chunking."""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path

from pypdf import PdfReader

from .config import settings

KNOWN_HYUNDAI_MODELS: list[tuple[str, re.Pattern[str]]] = [
    ("Alcazar", re.compile(r"\balcazar\b", re.IGNORECASE)),
    ("Creta Electric", re.compile(r"\bcreta\s*(?:electric|ev)\b", re.IGNORECASE)),
    ("Creta N Line", re.compile(r"\bcreta\s*n\s*line\b", re.IGNORECASE)),
    ("Creta", re.compile(r"\bcreta\b", re.IGNORECASE)),
    ("i20 N Line", re.compile(r"\bi20\s*n\s*line\b", re.IGNORECASE)),
    ("i20", re.compile(r"\bi20\b", re.IGNORECASE)),
    ("Aura", re.compile(r"\baura\b", re.IGNORECASE)),
    ("Bayon", re.compile(r"\bbayon\b", re.IGNORECASE)),
    ("Venue N Line", re.compile(r"\bvenue\s*n\s*line\b", re.IGNORECASE)),
    ("Venue", re.compile(r"\bvenue\b", re.IGNORECASE)),
    ("Verna", re.compile(r"\bverna\b", re.IGNORECASE)),
    ("Exter", re.compile(r"\bexter\b", re.IGNORECASE)),
    ("Tucson", re.compile(r"\btucson\b", re.IGNORECASE)),
    ("Ioniq 5", re.compile(r"\bioniq\s*5\b", re.IGNORECASE)),
    ("Ioniq 6", re.compile(r"\bioniq\s*6\b", re.IGNORECASE)),
    ("Ioniq 9", re.compile(r"\bioniq\s*9\b", re.IGNORECASE)),
    ("Grand i10 Nios", re.compile(r"\bgrand\s*i10\s*nios\b|\bnios\b", re.IGNORECASE)),
    ("Kona", re.compile(r"\bkona\b", re.IGNORECASE)),
    ("Palisade", re.compile(r"\bpalisade\b", re.IGNORECASE)),
    ("Santa Fe", re.compile(r"\bsanta\s*fe\b", re.IGNORECASE)),
    ("Elantra", re.compile(r"\belantra\b", re.IGNORECASE)),
    ("Sonata", re.compile(r"\bsonata\b", re.IGNORECASE)),
]


@dataclass
class ExtractedChunk:
    chunk_index: int
    page_number: int
    section_title: str
    content: str
    token_estimate: int


def compute_sha256(file_path: Path) -> str:
    digest = hashlib.sha256()
    with file_path.open("rb") as fh:
        for block in iter(lambda: fh.read(65536), b""):
            digest.update(block)
    return digest.hexdigest()


def normalize_model_name(raw: str | None) -> str | None:
    if not raw or not raw.strip():
        return None
    cleaned = raw.strip()
    for canonical, pattern in KNOWN_HYUNDAI_MODELS:
        if pattern.search(cleaned):
            return canonical
    # Capitalize cleanly if user entered a custom model name
    return re.sub(r"\s+", " ", cleaned)


def detect_vehicle_model(file_name: str, sample_text: str = "") -> str:
    """Detect Hyundai model name from filename first, then extracted brochure text."""
    for canonical, pattern in KNOWN_HYUNDAI_MODELS:
        if pattern.search(file_name):
            return canonical
    scores: dict[str, int] = {}
    excerpt = sample_text[:6000]
    for canonical, pattern in KNOWN_HYUNDAI_MODELS:
        count = len(pattern.findall(excerpt))
        if count:
            scores[canonical] = count
    if scores:
        return max(scores, key=scores.get)
    return "General Hyundai"


def detect_model_year(text: str, file_name: str = "") -> str | None:
    match = re.search(r"\b(202[0-9]|2030)\b", f"{file_name} {text[:2500]}")
    return match.group(1) if match else None


def _clean_page_text(raw: str) -> str:
    """Normalize PDF text while keeping line breaks that separate table/spec rows."""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t\f\v]+", " ", text)
    lines = [line.strip() for line in text.split("\n")]
    cleaned_lines: list[str] = []
    blank_streak = 0
    for line in lines:
        if not line:
            blank_streak += 1
            if blank_streak <= 1:
                cleaned_lines.append("")
        else:
            blank_streak = 0
            cleaned_lines.append(line)
    return "\n".join(cleaned_lines).strip()


def _looks_like_heading(line: str) -> bool:
    s = line.strip()
    if not s or len(s) < 3 or len(s) > 72:
        return False
    if s.endswith(".") or s.endswith(",") or "|" in s or ":" in s:
        return False
    if "Page " in s and " of " in s:
        return False
    if re.match(r"^(?:\d+[\.\)]\s+)?[A-Z][A-Za-z0-9 &/\-\(\)]+$", s):
        words = s.split()
        if 1 <= len(words) <= 8:
            return True
    if s.isupper() and any(ch.isalpha() for ch in s):
        return True
    return False


def _estimate_tokens(text: str) -> int:
    return max(1, int(len(text.split()) * 1.33))


def extract_and_chunk_pdf(
    file_path: Path,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
) -> tuple[int, list[ExtractedChunk], str, str]:
    """
    Extract text page-by-page from a PDF and split into overlapping section-aware chunks.

    Returns:
        (page_count, chunks, full_sample_text, summary)
    """
    size = chunk_size or settings.CHUNK_SIZE_CHARS
    overlap = chunk_overlap or settings.CHUNK_OVERLAP_CHARS

    reader = PdfReader(str(file_path))
    page_count = len(reader.pages)
    if page_count == 0:
        raise ValueError("The uploaded PDF contains zero pages.")

    chunks: list[ExtractedChunk] = []
    sample_parts: list[str] = []
    chunk_idx = 0

    for page_num, page in enumerate(reader.pages, start=1):
        try:
            raw_text = page.extract_text() or ""
        except Exception:
            raw_text = ""
        cleaned = _clean_page_text(raw_text)
        if not cleaned:
            continue

        if len("".join(sample_parts)) < 8000:
            sample_parts.append(cleaned)

        lines = cleaned.split("\n")
        sections: list[tuple[str, list[str]]] = []
        current_title = f"Page {page_num}"
        current_lines: list[str] = []

        for line in lines:
            if not line:
                current_lines.append("")
                continue
            if _looks_like_heading(line) and any(ln.strip() for ln in current_lines):
                sections.append((current_title, current_lines))
                current_title = line.strip()
                current_lines = []
            elif _looks_like_heading(line) and not any(ln.strip() for ln in current_lines):
                current_title = line.strip()
            else:
                current_lines.append(line)

        if current_lines or current_title:
            sections.append((current_title, current_lines))

        for title, sec_lines in sections:
            body = "\n".join(sec_lines).strip()
            if not body:
                continue
            full_section = f"{title}\n{body}" if title != f"Page {page_num}" else body
            if len(full_section) <= size:
                chunks.append(
                    ExtractedChunk(
                        chunk_index=chunk_idx,
                        page_number=page_num,
                        section_title=title,
                        content=full_section,
                        token_estimate=_estimate_tokens(full_section),
                    )
                )
                chunk_idx += 1
            else:
                start = 0
                while start < len(full_section):
                    end = min(len(full_section), start + size)
                    # Snap to nearest newline or space to avoid cutting words
                    if end < len(full_section):
                        nl = full_section.rfind("\n", start + size // 2, end)
                        sp = full_section.rfind(" ", start + size // 2, end)
                        cut = nl if nl > start else sp
                        if cut > start:
                            end = cut
                    piece = full_section[start:end].strip()
                    if piece:
                        chunks.append(
                            ExtractedChunk(
                                chunk_index=chunk_idx,
                                page_number=page_num,
                                section_title=title,
                                content=piece,
                                token_estimate=_estimate_tokens(piece),
                            )
                        )
                        chunk_idx += 1
                    if end >= len(full_section):
                        break
                    start = max(start + 1, end - overlap)

    if not chunks:
        raise ValueError(
            "No readable text could be extracted from this PDF. "
            "Scanned image-only PDFs require OCR before uploading."
        )

    sample_text = "\n".join(sample_parts)
    # Build concise summary from opening lines
    summary_lines = [ln.strip() for ln in sample_text.splitlines() if len(ln.strip()) > 20][:3]
    summary = " ".join(summary_lines)[:320]
    if len(" ".join(summary_lines)) > 320:
        summary = summary.rsplit(" ", 1)[0] + "..."

    return page_count, chunks, sample_text, summary
