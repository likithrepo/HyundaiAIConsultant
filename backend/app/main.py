"""FastAPI application entrypoint for the Hyundai Automotive RAG Assistant."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .auth import seed_demo_user
from .config import settings
from .database import init_db
from .routers import auth_router, chat_router, docs_router, market_router, platform_router
from .seed_brochures import ensure_seed_brochures
from .config import settings, initialize_storage
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    initialize_storage()

    logger.info(
        "Initializing database at %s",
        settings.DATABASE_PATH
    )

    init_db()
    seed_demo_user()
    seeded_count = ensure_seed_brochures()

    if seeded_count:
        logger.info(
            "Seeded %d verified Hyundai reference brochures.",
            seeded_count
        )

    logger.info(
        "AI provider=%s | Embedding provider=%s",
        settings.active_chat_provider(),
        settings.active_embedding_provider(),
    )

    yield

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="RAG-powered Hyundai Automotive Consultant API for brochure ingestion, comparison, and grounded recommendations.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["Health"])
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": settings.APP_NAME}


app.include_router(auth_router.router)
app.include_router(docs_router.router)
app.include_router(chat_router.router)
app.include_router(market_router.router)
app.include_router(platform_router.router)


# Serve built React frontend in production / Docker single-container mode
if settings.FRONTEND_DIST_DIR.exists():
    assets_dir = settings.FRONTEND_DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = settings.FRONTEND_DIST_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(
            str(settings.FRONTEND_DIST_DIR / "index.html"),
            headers={
                "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
                "Pragma": "no-cache",
            },
        )
