# Implementation Plan: Vercel Deployment Fix

## Overview

Five bugs prevent the app from running on Vercel. Tasks are ordered as: exploration tests → preservation tests → fixes → verification. The local/Docker path must remain unchanged throughout.

## Tasks

- [ ] 1. Write exploration tests that fail on unfixed code
  - [ ] 1.1. Write a test that imports `api/index.py` and asserts `app` is a `FastAPI` instance — this fails because the file does not exist yet
    _Requirements: bugfix.md 1.2, 2.2_
  - [ ] 1.2. Write a test that instantiates `Settings()` and asserts `settings.GEMINI_CHAT_MODEL` is not `"gemini-3.5-flash-lite"` — fails on unfixed code
    _Requirements: bugfix.md 1.5, 2.5_
  - [ ] 1.3. Write a test that loads and JSON-parses `vercel.json` and asserts it contains no top-level `"services"` key — fails on unfixed code
    _Requirements: bugfix.md 1.1, 2.1_

- [ ] 2. Write preservation tests that must pass on unfixed code
  - [ ] 2.1. Write a test that calls `init_db()` on an in-memory SQLite path and asserts the expected tables exist
    _Requirements: bugfix.md 3.1_
  - [ ] 2.2. Write a test that calls `seed_demo_user()` with `SEED_DEMO_USER=true` and asserts the demo user row is present
    _Requirements: bugfix.md 3.1_
  - [ ] 2.3. Write a test that calls `ensure_seed_brochures()` with `AUTO_SEED_BROCHURES=true` and asserts it returns a non-negative integer
    _Requirements: bugfix.md 3.1_
  - [ ] 2.4. Write a test that calls `retrieve_chunks()` without `GEMINI_API_KEY` set and asserts a list is returned (extractive fallback)
    _Requirements: bugfix.md 3.5_

- [ ] 3. Fix Bug 1 — replace `vercel.json` with valid Vercel configuration
  - [ ] 3.1. Delete the content of `vercel.json` and rewrite it using the standard `rewrites` array: route `/api/(.*)` → `/api/index` and `/(.*)` → `/index.html`; remove the invalid `"services"` key
    _Requirements: bugfix.md 1.1, 2.1_
  - [ ] 3.2. Add `"buildCommand"` and `"outputDirectory"` entries targeting the `frontend` Vite build so Vercel builds the SPA from the monorepo root
    _Requirements: bugfix.md 2.1_

- [ ] 4. Fix Bug 2 — create `api/index.py` Vercel entry point
  - [ ] 4.1. Create `api/index.py` at the repository root with a `sys.path` insertion for `backend/` followed by `from app.main import app`
    _Requirements: bugfix.md 1.2, 2.2_

- [ ] 5. Fix Bug 3 — guard brochure seeding in `backend/app/main.py`
  - [ ] 5.1. Wrap the `ensure_seed_brochures()` call in `lifespan` with `if settings.AUTO_SEED_BROCHURES:` so it is skipped when the flag is `false`
    _Requirements: bugfix.md 1.3, 2.3_

- [ ] 6. Fix Bug 5 — correct the default Gemini model name in `backend/app/config.py`
  - [ ] 6.1. Change the default value of `GEMINI_CHAT_MODEL` from `"gemini-3.5-flash-lite"` to `"gemini-2.0-flash-lite"`
    _Requirements: bugfix.md 1.5, 2.5_

- [ ] 7. Document Bug 4 — ephemeral SQLite and Vercel environment setup
  - [ ] 7.1. Add a **Deploying to Vercel** section to `README.md` listing required env vars, recommended env vars, and the flags to set (`AUTO_SEED_BROCHURES=false`, `APP_ENV=production`)
    _Requirements: bugfix.md 1.4, 2.4_
  - [ ] 7.2. Add matching entries to `.env.example` with inline comments explaining each Vercel-specific setting
    _Requirements: bugfix.md 2.4_

- [ ] 8. Run all tests and confirm fixes
  - [ ] 8.1. Run exploration tests (1.1–1.3) and confirm they now pass
    _Requirements: bugfix.md 2.1, 2.2, 2.5_
  - [ ] 8.2. Run preservation tests (2.1–2.4) and confirm they still pass
    _Requirements: bugfix.md 3.1, 3.5_
  - [ ] 8.3. Verify local `uvicorn` startup is unaffected: brochures are seeded, demo user is present
    _Requirements: bugfix.md 3.1_

## Notes

- Bug 4 (ephemeral `/tmp`) has no code fix — it is a Vercel platform constraint. The mitigation is operator documentation (task 7) and MongoDB configuration for user persistence (already supported by `mongo_store.py`).
- `AUTO_SEED_BROCHURES` defaults to `true` in `config.py`; operators must explicitly set it to `false` in the Vercel environment dashboard to prevent cold-start timeouts.
- The existing `allow_origin_regex=r"https://.*\.vercel\.app"` in `main.py` covers preview deployments. For a custom production domain, operators must add it to `CORS_ORIGINS`.
