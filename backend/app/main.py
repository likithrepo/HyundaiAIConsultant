
"""FastAPI application entrypoint for the Hyundai Automotive RAG Assistant."""

from __future__ import annotations

import logging
import mimetypes

# Windows registry sometimes maps .js to text/plain — override explicitly.
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("application/json", ".json")
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .auth import seed_demo_user
from .config import settings, initialize_storage
from .database import init_db
from .routers import (
    auth_router,
    chat_router,
    docs_router,
    market_router,
    platform_router,
)
from .seed_brochures import ensure_seed_brochures


# ---------------------------------------------------------
# Logging
# ---------------------------------------------------------

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

logger = logging.getLogger(__name__)


# ---------------------------------------------------------
# Application lifespan
# ---------------------------------------------------------

@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """
    Initialize application resources when the FastAPI application starts.

    Storage initialization is deliberately performed here rather than
    during module import. This avoids writing to the deployment directory
    when running in serverless environments such as Vercel.
    """

    logger.info("Starting Hyundai Automotive RAG Assistant...")

    try:
        # Initialize writable storage directories.
        initialize_storage()

        logger.info(
            "Initializing database at %s",
            settings.DATABASE_PATH,
        )

        # Initialize database tables.
        init_db()

        # Seed demo account.
        seed_demo_user()

        # Seed reference brochures only when explicitly enabled.
        # On Vercel, set AUTO_SEED_BROCHURES=false to avoid cold-start timeouts.
        seeded_count = ensure_seed_brochures() if settings.AUTO_SEED_BROCHURES else 0

        if seeded_count:
            logger.info(
                "Seeded %d verified Hyundai reference brochures.",
                seeded_count,
            )

        logger.info(
            "AI provider=%s | Embedding provider=%s",
            settings.active_chat_provider(),
            settings.active_embedding_provider(),
        )

        logger.info(
            "Hyundai Automotive RAG Assistant startup completed."
        )

    except Exception:
        logger.exception(
            "Application startup failed during initialization."
        )
        raise

    yield

    logger.info("Hyundai Automotive RAG Assistant shutting down.")


# ---------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "RAG-powered Hyundai Automotive Consultant API for "
        "brochure ingestion, comparison, and grounded recommendations."
    ),
    lifespan=lifespan,
)


# ---------------------------------------------------------
# CORS configuration
# ---------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------
# Health check
# ---------------------------------------------------------

@app.get("/api/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Check whether the API is responding."""

    return {
        "status": "ok",
        "service": settings.APP_NAME,
    }


# ---------------------------------------------------------
# API routers
# ---------------------------------------------------------

app.include_router(auth_router.router)
app.include_router(docs_router.router)
app.include_router(chat_router.router)
app.include_router(market_router.router)
app.include_router(platform_router.router)


# ---------------------------------------------------------
# React frontend serving
# Used for Docker / single-container deployments.
# Vercel frontend deployments normally serve React separately.
# ---------------------------------------------------------

if settings.FRONTEND_DIST_DIR.exists():

    assets_dir = settings.FRONTEND_DIST_DIR / "assets"

    if assets_dir.exists():
        app.mount(
            "/assets",
            StaticFiles(directory=str(assets_dir)),
            name="assets",
        )

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        """Serve the React single-page application."""

        if full_path.startswith("api/"):
            raise HTTPException(
                status_code=404,
                detail="API endpoint not found.",
            )

        candidate = settings.FRONTEND_DIST_DIR / full_path

        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))

        index_file = settings.FRONTEND_DIST_DIR / "index.html"

        if not index_file.exists():
            raise HTTPException(
                status_code=404,
                detail="Frontend build not found.",
            )

        return FileResponse(
            str(index_file),
            headers={
                "Cache-Control": (
                    "no-store, no-cache, must-revalidate, max-age=0"
                ),
                "Pragma": "no-cache",
            },
        )
