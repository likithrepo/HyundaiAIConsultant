# HYUNDAI INTELLIGENCE

> **Explore. Compare. Discover Your Perfect Hyundai.**
>
> An independent, full-stack **AI-powered Hyundai Automotive Assistant** built with **Retrieval-Augmented Generation (RAG)**, **Google Gemini API** (exclusive LLM & embedding provider — no OpenAI), **Gmail SMTP 6-digit OTP email verification**, hybrid vector + BM25 search, PDF brochure management, vehicle comparisons, and UK used-car market analytics.

> *Disclaimer: Hyundai Intelligence is an independent software project built for demonstration and educational purposes. It is not officially affiliated with, endorsed by, or sponsored by Hyundai Motor Company or Hyundai Motor India Ltd.*

---

## Key Features

- **Public Landing Page (`/`)**: Modern automotive-tech hero, RAG preview card, capabilities overview, workflow explanation, and independent-project disclaimer.
- **Secure Authentication & Gmail OTP Verification**:
  - Registration (`/register`) with password strength meter, confirm password validation, and duplicate email checks.
  - **Real Gmail SMTP 6-digit OTP verification (`/verify-email`)** — cryptographically secure 6-digit OTPs hashed in the database, 5-minute expiration, single-use, 60-second resend cooldown, max 5 attempts per OTP, hourly rate limiting, and honest error reporting if SMTP fails or isn't configured.
  - Unverified users are blocked (`403 EMAIL_NOT_VERIFIED`) from protected routes.
  - JWT access tokens + rotating HttpOnly refresh token cookies, `logout-all` session revocation, and non-enumerating **Forgot / Reset Password** flow (`/forgot-password`, `/reset-password`).
- **Dashboard Overview (`/app`)**: Real database KPIs (total brochures, processed documents, conversations, available models), recent conversations, recent brochures, and audit log activity.
- **Document Management (`/app/documents`)**:
  - Drag-and-drop PDF uploads (25 MB limit, `%PDF-` signature check, SHA-256 duplicate prevention).
  - Background PDF extraction, semantic chunking, embedding generation, and progress bar (`processing_progress`).
  - **Embedded PDF preview modal** with download, **chunk inspector drawer**, re-index, and confirmation delete modal (safely removing file + vector/FTS5 chunks).
  - Strict document ownership isolation (`is_public = 1` read-only reference brochures vs private user-owned uploads).
- **Real Hybrid RAG Pipeline**:
  - `PDF Upload → Extraction → Cleaning → Chunking → Embedding (gemini-embedding-001 3072-dim) → Vector + FTS5 Indexing → Query Understanding & Decomposition → Hybrid RRF Retrieval → Grounded Gemini Generation → Clickable Page Citations`.
  - Prompt-injection fencing (`<brochure_context>` untrusted-data framing).
  - Refuses unsupported queries (e.g., models/specs absent from brochures) instead of fabricating data.
- **AI Automotive Consultant (`/app/chat`)**: Feature lists (Alcazar), side-by-side comparisons (Alcazar vs Creta), variant hierarchies (Executive / Prestige / Platinum / Signature), personalized recommendations (i20 vs Aura), clickable citation drawer, follow-up suggestions, and persistent multi-turn conversation memory.
- **Vehicle Explorer (`/app/vehicles`)**: Dynamically populated from indexed brochures only — search, category filters, extracted variant chips, and direct *Ask AI* / *Compare* shortcuts.
- **Compare Studio (`/app/compare`)**: Structured multi-category comparison tables with source citations.
- **Market Data Analytics (`/app/market`)**: Reusable CSV ingestion for UK used-car Hyundai datasets (`model, year, price, transmission, mileage, fuelType, tax(£), mpg, engineSize`) with cleaning, duplicate & anomaly detection, charts, and *Publish Summary PDF to RAG*.
- **Chat History (`/app/history`)** & **Settings (`/app/settings`)**: Search/resume/delete chats, update profile, change password, revoke all sessions, and manage preferences.

---

## Architecture & Honest Technology Stack

| Layer | Local Runtime (Active) | Production Option |
|---|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide React | Vercel (SPA build) |
| **Backend** | Python 3.11+ (tested on 3.14.1), FastAPI, Pydantic | Render |
| **Database** | SQLite (WAL mode) + FTS5 BM25 full-text index | PostgreSQL (`backend/migrations/001_initial_postgresql.sql`) |
| **Auth / Crypto** | `scrypt` password hashing, HMAC-SHA256 HS256 JWT, rotating DB refresh sessions, SHA-256 OTP hashes | Same |
| **PDF Extraction** | `pypdf` page-level extraction & heading-aware chunking | Same |
| **Embeddings & LLM** | **Google Gemini API ONLY** (`gemini-embedding-001` 3072-dim vectors; chat fallback chain `gemini-4-hydrogen` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → local strict extractive RAG) | Same |
| **Email** | Python `smtplib` + Gmail SMTP (`STARTTLS` on port `587` / SSL `465`) using Google App Password | Same |

> **Why SQLite + `pypdf` + Gemini Embeddings locally?** On Windows Python 3.14, heavy native ML packages (`torch`/`sentence-transformers`/`chromadb`) have incomplete wheels. The project runs zero-bloat with real SQLite WAL + FTS5 BM25 + 3072-dim Gemini vector cosine similarity fused via Reciprocal Rank Fusion (RRF), while shipping `backend/migrations/001_initial_postgresql.sql` for managed PostgreSQL (Supabase / Render Postgres) deployments.

---

## Project Structure

```text
├── .env.example
├── README.md
├── DEMO_GUIDE.md
├── Dockerfile
├── docker-compose.yml
├── render.yaml
├── backend/
│   ├── migrations/
│   │   └── 001_initial_postgresql.sql   # Production PostgreSQL schema
│   ├── app/
│   │   ├── main.py                      # FastAPI entry, router mounting, static SPA serving
│   │   ├── config.py                    # Env config, OTP/SMTP/Gemini settings
│   │   ├── database.py                  # Schema, migrations, audit logging
│   │   ├── auth.py                      # scrypt, JWT, OTP generation, rotating refresh sessions
│   │   ├── email_service.py             # Gmail SMTP OTP & password reset delivery
│   │   ├── models.py                    # Pydantic request/response schemas
│   │   ├── prompts.py                   # Dedicated prompt-engineering module
│   │   ├── pdf_processor.py             # PDF extraction, cleaning, semantic chunking
│   │   ├── rag_engine.py                # Hybrid RRF (Gemini vectors + FTS5 BM25) scoped by owner
│   │   ├── agent.py                     # Query understanding, decomposition & Gemini generation
│   │   ├── market_service.py            # CSV cleaning, anomaly audit & PDF summary publishing
│   │   ├── seed_brochures.py            # 4 verified public Hyundai reference PDFs
│   │   └── routers/
│   │       ├── auth_router.py           # /api/v1/auth/* & /api/auth/*
│   │       ├── docs_router.py           # /api/v1/documents/* & /api/documents/*
│   │       ├── chat_router.py           # /api/chat, /api/conversations, /api/compare
│   │       ├── market_router.py         # /api/market/*
│   │       └── platform_router.py       # /health, /api/v1/dashboard, /vehicles, /settings
│   └── tests/
│       └── test_api.py                  # 13 comprehensive end-to-end test suites
└── frontend/
    └── src/
        ├── App.tsx                      # React Router & route guards
        ├── api/client.ts                # Typed API client
        ├── context/AuthContext.tsx      # Auth & OTP state
        ├── components/                  # Layout, BrandMark, CitationDrawer, MarkdownMessage
        └── pages/                       # Landing, Auth, VerifyEmail, ForgotPassword, Overview,
                                         # Chat, Vehicles, Compare, Documents, Market, History, Settings
```

---

## Deploying to Vercel

The repository ships with a `vercel.json` and `api/index.py` that wire up Vercel's static-site builder (Vite frontend) and Python serverless runtime (FastAPI backend) on the same domain.

### Required environment variables (set in Vercel dashboard → Settings → Environment Variables)

| Variable | Purpose |
|---|---|
| `APP_ENV` | Set to `production` |
| `JWT_SECRET_KEY` | Long random secret — `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `SMTP_EMAIL` | Gmail address for OTP emails |
| `SMTP_APP_PASSWORD` | 16-char [Google App Password](https://myaccount.google.com/apppasswords) |
| `AUTO_SEED_BROCHURES` | **Set to `false`** — prevents cold-start timeout from PDF generation |

### Recommended environment variables

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string — without this, users are stored in `/tmp` and lost on each cold start |
| `MONGODB_DB_NAME` | Atlas database name |
| `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` | Override demo account credentials in production |

### Important limitations on Vercel

- **Ephemeral storage**: Vercel serverless functions write to `/tmp`, which is reset between invocations. This means uploaded PDFs and conversation history do not persist beyond a single cold-start lifetime. For durable uploads, configure an external object store (AWS S3, Cloudflare R2).
- **User accounts**: Configure `MONGODB_URI` so user records survive cold starts. Without it, the demo user is re-seeded on each restart but custom-registered accounts are lost.
- **Brochure seeding**: Set `AUTO_SEED_BROCHURES=false`. Reference brochures can be uploaded manually through the Document Management UI after first login.

---

## Setup & Local Execution

### 1. Configure Environment Variables

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Set these values in `.env`:

- `GEMINI_API_KEY`: Your Google Gemini API key (Google AI Studio).
- `JWT_SECRET_KEY`: Random secret (`python -c "import secrets; print(secrets.token_urlsafe(48))"`).
- **Gmail SMTP (for real 6-digit OTP email delivery)**:
  1. Enable **2-Step Verification** on your Gmail account.
  2. Go to [Google App Passwords](https://myaccount.google.com/apppasswords) and generate a 16-character App Password for *Mail*.
  3. Add to `.env`:
     ```env
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=587
     SMTP_EMAIL=your-address@gmail.com
     SMTP_APP_PASSWORD=xxxx xxxx xxxx xxxx
     ```
  *(Never use your normal Gmail password, and never commit `.env`.)*

### 2. Install & Build Frontend

```powershell
Set-Location frontend
npm install
npm run build
Set-Location ..
```

### 3. Run the Application

```powershell
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000` in your browser:
- **Public Landing Page**: `http://127.0.0.1:8000/`
- **Interactive API Docs (Swagger)**: `http://127.0.0.1:8000/docs`
- **Health Check**: `http://127.0.0.1:8000/health`

Pre-verified demo consultant account (for quick review):
- **Email**: `consultant@hyundai-demo.local`
- **Password**: `Hyundai@2026`

*(To test live Gmail OTP verification, click **Register** on the landing page with a real email after filling `SMTP_EMAIL` and `SMTP_APP_PASSWORD` in `.env`.)*

### 4. Run Automated Tests

```powershell
python backend/tests/test_api.py
```

The test suite runs against an isolated temporary SQLite DB and mocks SMTP transport to verify **all 13 suites**: health endpoints, OpenAPI routes, 401 auth gating, validation & honest SMTP error reporting, complete OTP lifecycle (cooldown, attempts, invalidation, expiry, single-use), refresh rotation & `logout-all`, forgot/reset password, seeded public brochures, PDF upload + duplicate `409` + strict user ownership isolation (`403`), all 5 RAG flows (including unsupported query refusal), dashboard/vehicles/recommend/settings APIs, and Market CSV ingestion/publish-to-RAG.

---

## Core API Reference

| Group | Endpoints |
|---|---|
| **Health** | `GET /health`, `GET /api/health` |
| **Auth** | `POST /api/v1/auth/register`, `verify-email`, `resend-otp`, `login`, `refresh`, `logout`, `logout-all`, `forgot-password`, `reset-password`, `GET /api/v1/auth/me` |
| **Dashboard** | `GET /api/v1/dashboard/overview` |
| **Documents** | `POST /api/v1/documents/upload`, `GET /api/v1/documents`, `GET /{id}`, `GET /{id}/preview`, `GET /{id}/status`, `POST /{id}/reprocess`, `DELETE /{id}` |
| **Vehicles** | `GET /api/v1/vehicles`, `GET /{id}`, `GET /{id}/variants`, `POST /compare`, `POST /recommend` |
| **AI Chat** | `POST /api/chat`, `GET /api/conversations`, `GET/DELETE /api/conversations/{id}`, `POST /api/compare` |
| **Market CSV** | `POST /api/market/upload`, `GET /api/market/summary`, `GET /api/market/listings`, `POST /api/market/publish-rag`, `DELETE /api/market` |
| **Settings** | `GET/PUT /api/v1/settings/profile`, `PUT /api/v1/settings/password`, `PUT /api/v1/settings/preferences` |

---

## Security Highlights

- Passwords hashed with `scrypt`; OTPs and reset tokens stored strictly as HMAC-SHA256 digests.
- Single-use OTPs expire in 5 minutes, lock after 5 wrong guesses, enforce 60-second resend cooldown, and rate-limit hourly issuance.
- Private user-uploaded PDFs are isolated by `owner_id` across metadata, preview, delete, and RAG retrieval.
- Brochure text is fenced inside `<brochure_context>` tags as untrusted data to mitigate prompt injection.
- Secrets stay strictly in `.env` (gitignored); `/health` never exposes keys or credentials.
