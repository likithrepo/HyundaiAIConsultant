# Bugfix: Vercel Deployment Failures

## Introduction

The Hyundai Automotive RAG Assistant runs correctly when started locally (via `uvicorn` or Docker) but fails entirely when deployed to Vercel. Five distinct defects are present. Together they prevent the backend from being discovered by Vercel's routing layer, cause the Python serverless function to never start, lose all state between requests, timeout on cold starts, and silently break the Gemini AI integration.

---

## Bug Analysis

### Current Behavior (Defect)

The deployment reaches Vercel but the application is non-functional.

1.1 WHEN Vercel reads `vercel.json`, THEN the system uses an unsupported `"services"` key and `{ "destination": { "service": "..." } }` rewrite syntax that Vercel does not recognise, so routing is never configured and all requests return 404.

1.2 WHEN Vercel attempts to locate the Python serverless entry point, THEN the system has no `api/index.py` (or equivalent) file at the repository root, so the FastAPI application object is never registered as a Vercel function and the backend never serves any request.

1.3 WHEN the Vercel serverless function completes a cold start and calls `ensure_seed_brochures()` inside the FastAPI lifespan, THEN the system generates synthetic PDFs, writes them to `/tmp`, and runs the full RAG indexing pipeline synchronously, causing the function to exceed Vercel's execution timeout before the first real request is served.

1.4 WHEN any request triggers a new Vercel cold start (after the previous instance was recycled), THEN the system reads from `/tmp/hyundai-data/hyundai_rag.db` which no longer exists, so all user accounts, conversations, and document indexes are silently lost and the demo user must be re-seeded from scratch on every invocation.

1.5 WHEN the AI provider resolves to `"gemini"` and the system initialises the chat model, THEN the configured model name `gemini-3.5-flash-lite` is not a valid Google Generative AI model name, so every chat and embedding call fails with an API error and the assistant cannot answer any question.

---

### Expected Behavior (Correct)

2.1 WHEN Vercel reads `vercel.json`, THEN the system SHALL provide a valid configuration using the standard `"rewrites"` array with string URL destinations so that all `/api/*` paths are forwarded to the Python function and all other paths are served by the built Vite SPA.

2.2 WHEN Vercel builds and deploys the project, THEN the system SHALL provide an `api/index.py` file at the repository root that imports and exposes the FastAPI `app` object so that Vercel can register it as a serverless function.

2.3 WHEN the FastAPI lifespan runs on a Vercel cold start, THEN the system SHALL skip the `ensure_seed_brochures()` call (or gate it behind a non-blocking flag) so that startup completes within Vercel's timeout and the function becomes ready to serve requests immediately.

2.4 WHEN a request arrives on Vercel and the SQLite database does not exist in `/tmp`, THEN the system SHALL re-initialise the schema and re-seed the demo user transparently on each cold start, AND SHALL document that persistent storage (MongoDB for users, external object store for uploads) must be configured via environment variables for data to survive across invocations.

2.5 WHEN the AI provider resolves to `"gemini"`, THEN the system SHALL use a valid Google Generative AI model name (e.g. `gemini-2.0-flash-lite` or `gemini-1.5-flash`) as the default, so that chat and embedding API calls succeed.

---

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the application is started locally via `uvicorn app.main:app` or `docker-compose up`, THEN the system SHALL CONTINUE TO seed the SQLite database, serve the React SPA from `frontend/dist`, and auto-seed reference brochures exactly as before.

3.2 WHEN a user uploads a custom PDF brochure via the `/api/documents` endpoint on a local instance, THEN the system SHALL CONTINUE TO process and index the document in the same SQLite + file-system pipeline.

3.3 WHEN `MONGODB_URI` is configured, THEN the system SHALL CONTINUE TO mirror user account records to MongoDB Atlas as before.

3.4 WHEN the application runs in development mode (`APP_ENV=development`), THEN the system SHALL CONTINUE TO expose demo credentials in the `/api/auth/config` response as before.

3.5 WHEN `GEMINI_API_KEY` is absent or `AI_PROVIDER=extractive`, THEN the system SHALL CONTINUE TO fall back to the TF-IDF + FTS5 extractive RAG pipeline without calling any external AI API.
