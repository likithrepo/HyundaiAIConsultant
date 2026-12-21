"""Lightweight open-web search snippet fetcher for RAG fallback when brochures lack an answer."""

from __future__ import annotations

import html
import logging
import re
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

import httpx

logger = logging.getLogger(__name__)


def _clean_html(raw: str) -> str:
    text = re.sub(r"<[^>]+>", " ", raw)
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def _unwrap_ddg_url(href: str) -> str:
    href = html.unescape(href.strip())
    if href.startswith("//"):
        href = "https:" + href
    parsed = urlparse(href)
    if "duckduckgo.com" in parsed.netloc and parsed.path.startswith("/l/"):
        qs = parse_qs(parsed.query)
        uddg = qs.get("uddg")
        if uddg:
            return unquote(uddg[0])
    return href


def search_web_snippets(query: str, max_results: int = 6, timeout: float = 6.0) -> list[dict[str, str]]:
    """
    Fetch top real web search snippets via DuckDuckGo Lite (zero extra API key required).
    Returns a list of {title, url, snippet}. Fails gracefully to [] on timeout or block.
    """
    if not query or not query.strip():
        return []
    try:
        resp = httpx.get(
            "https://lite.duckduckgo.com/lite/",
            params={"q": query.strip()},
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
                )
            },
            timeout=timeout,
            follow_redirects=True,
        )
        if resp.status_code != 200 or "anomaly" in resp.text.lower()[:4000]:
            return []
        body = resp.text

        # Extract result links and adjacent snippets (DuckDuckGo Lite uses single quotes)
        link_matches = re.findall(
            r'<a[^>]+href=["\']([^"\']+)["\'][^>]*class=["\']result-link["\'][^>]*>(.*?)</a>'
            r'|<a[^>]+class=["\']result-link["\'][^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',
            body,
            flags=re.IGNORECASE | re.DOTALL,
        )
        snip_matches = re.findall(
            r'<td[^>]+class=["\']result-snippet["\'][^>]*>(.*?)</td>',
            body,
            flags=re.IGNORECASE | re.DOTALL,
        )

        results: list[dict[str, str]] = []
        for idx, lm in enumerate(link_matches):
            href = lm[0] or lm[2]
            title = _clean_html(lm[1] or lm[3])
            url = _unwrap_ddg_url(href)
            if not url.startswith("http") or not title:
                continue
            snippet = _clean_html(snip_matches[idx]) if idx < len(snip_matches) else ""
            results.append({"title": title, "url": url, "snippet": snippet})
            if len(results) >= max_results:
                break
        return results
    except Exception as exc:
        logger.warning("Web search fallback fetch failed: %s", exc)
        return []


def format_web_context(results: list[dict[str, str]]) -> str:
    if not results:
        return "NO LIVE WEB SEARCH RESULTS RETRIEVED."
    blocks = []
    for i, item in enumerate(results, start=1):
        blocks.append(
            f"[W{i}] Title: {item['title']}\nURL: {item['url']}\nSnippet: {item['snippet']}"
        )
    return "\n\n".join(blocks)


def format_web_sources_markdown(results: list[dict[str, str]]) -> str:
    if not results:
        return ""
    lines = ["", "---", "#### Web Sources *(Not from uploaded brochures)*"]
    for i, item in enumerate(results, start=1):
        lines.append(f"{i}. [{item['title']}]({item['url']})")
    return "\n".join(lines)
