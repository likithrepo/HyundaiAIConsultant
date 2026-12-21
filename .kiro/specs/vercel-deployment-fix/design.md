# Design: Vercel Deployment Fix

## Bug Details

Five bugs in the existing codebase combine to make the application completely non-functional on Vercel:

1. `vercel.json` uses a non-existent `services` key — Vercel ignores the entire config and serves nothing.
2. No `api/index.py` exists — Vercel cannot discover the FastAPI ASGI app as a serverless function.
3. `ensure_seed_brochures()` runs synchronously on every cold start — the Vercel function times out before the first request.
4. `/tmp` is ephemeral on Vercel — SQLite data (users, conversations, documents) is lost between invocations.
5. Default Gemini model `gemini-3.5-flash-lite` is not a valid Google Generative AI identifier — every AI call fails.

## Expected Behavior

After the fixes:
- Vercel can parse `vercel.json` and route `/api/*` to the Python function and everything else to the Vite SPA.
- `api/index.py` exposes the FastAPI `app` object so Vercel registers it as a serverless function.
- Cold starts complete within Vercel's timeout (brochure seeding is opt-in via `AUTO_SEED_BROCHURES`).
- The ephemeral SQLite limitation is documented so operators configure MongoDB for user persistence.
- The Gemini chat model defaults to `gemini-2.0-flash-lite`, a valid and currently-available model.

## Hypothesized Root Cause

- **Bug 1 & 2**: The `vercel.json` appears to have been authored using a fictitious multi-service format inspired by Docker Compose or another platform, rather than Vercel's actual configuration spec. The standard Vercel Python + SPA pattern was never implemented.
- **Bug 3**: `ensure_seed_brochures()` was designed for a persistent server (Docker/local) where startup cost is paid once. No guard was added for the serverless context.
- **Bug 4**: The `DATA_DIR` correctly redirects to `/tmp` on Vercel, but the ephemerality of `/tmp` between Vercel function invocations was not documented as a deployment constraint.
- **Bug 5**: `gemini-3.5-flash-lite` is a non-existent model name — likely a typographical error mixing `gemini-1.5-flash` and `gemini-2.0-flash-lite`.

## Fix Implementation

See the **Components and Changes** section below for the exact code changes required for each fix.

## Overview

Five independent bugs prevent this FastAPI + React app from running on Vercel. The fixes are surgical — no architectural changes are needed. Each fix is scoped to the smallest change that resolves the defect without breaking the local/Docker path.

**Key decisions:**

- Replace the invalid `vercel.json` with a standard Vercel config that uses a single Python serverless function mounted at `/api`.
- Add `api/index.py` as the Vercel entry point; it imports `app` from the existing `backend/app/main.py`.
- Gate `ensure_seed_brochures()` behind an env-var flag (`AUTO_SEED_BROCHURES`) that defaults `false` on Vercel.
- Correct the default Gemini chat model to `gemini-2.0-flash-lite`.
- Document the ephemeral `/tmp` limitation in the README so operators know to configure MongoDB and an external file store for persistent data.

---

## Architecture

```mermaid
graph TD
    Browser -->|GET /| Vercel_Edge[Vercel Edge / CDN]
    Browser -->|/api/*| Vercel_Fn[Vercel Python Function\napi/index.py]
    Vercel_Edge -->|static assets| FrontendDist[Frontend Vite Build\nfrontend/dist]
    Vercel_Fn -->|imports| FastAPI[backend/app/main.py\nFastAPI app]
    FastAPI --> SQLite[/tmp/hyundai-data/\nhyundai_rag.db]
    FastAPI -->|optional| MongoDB[(MongoDB Atlas\nuser persistence)]
    FastAPI -->|GEMINI_API_KEY| GeminiAPI[Google Generative AI]
```

On Vercel, the frontend SPA is deployed as a static site and the backend runs as a Python serverless function. Both share the same domain via `rewrites` in `vercel.json`, so cookies and same-origin constraints work correctly.

---

## Components and Changes

### 1. `vercel.json` — Replace entirely

The current file uses a non-existent `services` key. The correct Vercel format for a FastAPI backend + Vite frontend is:

```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api/index" },
    { "source": "/(.*)",      "destination": "/index.html"  }
  ]
}
```

The `builds` array is not needed when using the default Vercel project settings — `outputDirectory` for the frontend and the Python function directory are discovered automatically. If the project uses a monorepo structure, `buildCommand` / `outputDirectory` overrides are added in the Vercel project dashboard, not in `vercel.json`.

Vercel routes `/api/*` to the Python serverless function and everything else to the Vite-built `index.html` for client-side routing.

### 2. `api/index.py` — New file

Vercel Python runtime looks for `api/index.py` (or any `.py` in `api/`) at the repository root. The file is minimal:

```python
# api/index.py
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "backend"))
from app.main import app  # noqa: F401 — Vercel imports this as the ASGI entry point
```

The `sys.path` manipulation ensures `backend/app` is importable without renaming any existing module.

### 3. `backend/app/config.py` — Default model name fix

Change:
```python
GEMINI_CHAT_MODEL: str = os.getenv("GEMINI_CHAT_MODEL", os.getenv("LLM_MODEL", "gemini-3.5-flash-lite"))
```
To:
```python
GEMINI_CHAT_MODEL: str = os.getenv("GEMINI_CHAT_MODEL", os.getenv("LLM_MODEL", "gemini-2.0-flash-lite"))
```

`gemini-2.0-flash-lite` is the cheapest currently-available Gemini text model and a valid API identifier. Operators can override via `GEMINI_CHAT_MODEL` env var.

### 4. `backend/app/main.py` — Guard brochure seeding on Vercel

The `ensure_seed_brochures()` call runs the full PDF-generation and RAG-indexing pipeline synchronously during lifespan startup. On Vercel this triggers on every cold start and exceeds the function timeout.

The fix gates it behind `settings.AUTO_SEED_BROCHURES` (already defined in `config.py`; defaults `true` for Docker/local). On Vercel, operators set `AUTO_SEED_BROCHURES=false` via the Vercel environment variables dashboard to skip seeding.

The lifespan becomes:

```python
seeded_count = 0
if settings.AUTO_SEED_BROCHURES:
    seeded_count = ensure_seed_brochures()
if seeded_count:
    logger.info("Seeded %d verified Hyundai reference brochures.", seeded_count)
```

`init_db()` and `seed_demo_user()` are lightweight (schema creation + one upsert) and are kept unconditional so the database schema and demo account are always present on cold start.

### 5. Documentation — `README.md` and `.env.example`

Add a **Deploying to Vercel** section explaining:
- Set `AUTO_SEED_BROCHURES=false` to prevent cold-start timeouts.
- Set `MONGODB_URI` + `MONGODB_DB_NAME` for persistent user accounts (without it, users are reset on each cold start).
- Document uploads (`/api/documents`) only persist within the same `/tmp` lifetime; a cloud object store (S3, Cloudflare R2) is needed for durable upload storage.
- Set `GEMINI_API_KEY`, `JWT_SECRET_KEY`, `SMTP_EMAIL`, `SMTP_APP_PASSWORD` as Vercel environment variables.

---

## Data Models

No schema changes. The SQLite schema is unchanged; the MongoDB mirror is unchanged. The only data-layer concern is operator awareness that `/tmp` is non-persistent on Vercel (documented, not patched).

---

## Error Handling

- If `api/index.py` cannot import `backend/app/main.py` (e.g. missing dependency), Vercel returns a 500 with a build log error. The fix ensures the `sys.path` insertion precedes the import.
- If `GEMINI_API_KEY` is not set, `active_chat_provider()` returns `"extractive"` and no Gemini call is made — existing graceful fallback is preserved.
- If `AUTO_SEED_BROCHURES=false` and no brochures are pre-indexed, the RAG engine returns an extractive or web-fallback answer. This is acceptable behaviour on Vercel.

---

## Testing Strategy

Unit and integration tests are the right approach here — no property-based tests are warranted for deployment configuration or model name strings.

**Exploration tests (fail on unfixed code):**

- T1: Import `api/index.py` and assert `app` is a `FastAPI` instance — fails before the file exists.
- T2: Instantiate `Settings()` and assert `settings.GEMINI_CHAT_MODEL` is a known-valid Gemini model name — fails with `gemini-3.5-flash-lite`.
- T3: Parse `vercel.json` with the JSON schema and assert no `"services"` key is present — fails before the fix.

**Preservation tests (pass on unfixed code):**

- P1: `ensure_seed_brochures()` is callable and returns an integer when `AUTO_SEED_BROCHURES=true`.
- P2: `init_db()` creates the expected tables in a fresh in-memory SQLite database.
- P3: `seed_demo_user()` inserts the demo account when `SEED_DEMO_USER=true`.
- P4: The TF-IDF RAG pipeline returns results without `GEMINI_API_KEY` set.
