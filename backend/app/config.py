
"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

# Load local environment files.
# On Vercel, environment variables are supplied by the platform.
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Central runtime configuration for Hyundai Intelligence."""

    APP_NAME: str = os.getenv("APP_NAME", "Hyundai Intelligence")
    APP_ENV: str = os.getenv("APP_ENV", "development")
    DEBUG: bool = os.getenv("DEBUG", "false").lower() in (
        "1", "true", "yes"
    )

    # Runtime environment detection
    IS_VERCEL: bool = bool(os.getenv("VERCEL"))

    _VERCEL_HOST: str = (
        os.getenv("VERCEL_PROJECT_PRODUCTION_URL")
        or os.getenv("VERCEL_URL")
        or ""
    ).strip()

    _DEFAULT_PUBLIC_URL: str = (
        f"https://{_VERCEL_HOST}"
        if _VERCEL_HOST
        else "http://127.0.0.1:8000"
    )

    # Public URLs
    FRONTEND_URL: str = os.getenv(
        "FRONTEND_URL", _DEFAULT_PUBLIC_URL
    ).rstrip("/")

    BACKEND_URL: str = os.getenv(
        "BACKEND_URL", _DEFAULT_PUBLIC_URL
    ).rstrip("/")

    # Security / JWT / Refresh
    SECRET_KEY: str = (
        os.getenv("JWT_SECRET_KEY")
        or secrets.token_urlsafe(48)
    )

    _USING_EPHEMERAL_SECRET: bool = not bool(
        os.getenv("JWT_SECRET_KEY")
    )

    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")

    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
    )

    REFRESH_TOKEN_EXPIRE_DAYS: int = int(
        os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7")
    )

    # OTP & Password Reset
    OTP_EXPIRE_MINUTES: int = int(
        os.getenv("OTP_EXPIRE_MINUTES", "5")
    )

    OTP_RESEND_COOLDOWN_SECONDS: int = int(
        os.getenv("OTP_RESEND_COOLDOWN_SECONDS", "60")
    )

    OTP_MAX_ATTEMPTS: int = int(
        os.getenv("OTP_MAX_ATTEMPTS", "5")
    )

    OTP_MAX_PER_HOUR: int = int(
        os.getenv("OTP_MAX_PER_HOUR", "8")
    )

    RESET_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("RESET_TOKEN_EXPIRE_MINUTES", "30")
    )

    # Gmail SMTP
    SMTP_HOST: str = os.getenv(
        "SMTP_HOST", "smtp.gmail.com"
    )

    SMTP_PORT: int = int(
        os.getenv("SMTP_PORT", "587")
    )

    SMTP_EMAIL: str = os.getenv(
        "SMTP_EMAIL", ""
    ).strip()

    SMTP_APP_PASSWORD: str = os.getenv(
        "SMTP_APP_PASSWORD", ""
    ).strip()

    # Storage paths
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")

    MONGODB_URI: str = os.getenv(
        "MONGODB_URI", ""
    ).strip()

    MONGODB_DB_NAME: str = os.getenv(
        "MONGODB_DB_NAME", ""
    ).strip()

    MONGODB_USERS_COLLECTION: str = os.getenv(
        "MONGODB_USERS_COLLECTION",
        "hyundai_users",
    ).strip() or "hyundai_users"

    # Vercel allows temporary writes under /tmp.
    # Other environments use the backend data directory.
    _DEFAULT_DATA_DIR: str = (
        "/tmp/hyundai-data"
        if IS_VERCEL
        else str(BASE_DIR / "data")
    )

    _RAW_DATA_DIR: str = os.getenv("DATA_DIR", "").strip()
    DATA_DIR: Path = Path(
        "/tmp/hyundai-data"
        if IS_VERCEL and (not _RAW_DATA_DIR or not _RAW_DATA_DIR.startswith("/tmp"))
        else (_RAW_DATA_DIR or _DEFAULT_DATA_DIR)
    )

    _RAW_UPLOAD_DIR: str = os.getenv("DOCUMENT_STORAGE_PATH", "").strip()
    UPLOAD_DIR: Path = Path(
        str(DATA_DIR / "uploads")
        if IS_VERCEL and (not _RAW_UPLOAD_DIR or not _RAW_UPLOAD_DIR.startswith("/tmp"))
        else (_RAW_UPLOAD_DIR or str(DATA_DIR / "uploads"))
    )

    _RAW_DB_PATH: str = os.getenv("SQLITE_DB_PATH", "").strip()
    DATABASE_PATH: Path = Path(
        str(DATA_DIR / "hyundai_rag.db")
        if IS_VERCEL and (not _RAW_DB_PATH or not _RAW_DB_PATH.startswith("/tmp"))
        else (_RAW_DB_PATH or str(DATA_DIR / "hyundai_rag.db"))
    )

    SEED_BROCHURES_DIR: Path = (
        BASE_DIR / "sample_brochures"
    )

    OFFICIAL_BROCHURES_DIR: Path = (
        BASE_DIR / "official_brochures"
    )

    FRONTEND_DIST_DIR: Path = (
        PROJECT_ROOT / "frontend" / "dist"
    )

    SEED_FAST_INDEX: bool = os.getenv(
        "SEED_FAST_INDEX", "true"
    ).lower() in ("1", "true", "yes")

    # Upload limits
    MAX_UPLOAD_SIZE_MB: int = int(
        os.getenv("MAX_UPLOAD_SIZE_MB", "25")
    )

    ALLOWED_EXTENSIONS: tuple[str, ...] = (".pdf",)

    # Chunking parameters
    CHUNK_SIZE_CHARS: int = int(
        os.getenv("CHUNK_SIZE_CHARS", "1400")
    )

    CHUNK_OVERLAP_CHARS: int = int(
        os.getenv("CHUNK_OVERLAP_CHARS", "240")
    )

    # RAG retrieval parameters
    RETRIEVAL_TOP_K: int = int(
        os.getenv("RETRIEVAL_TOP_K", "12")
    )

    MIN_SUPPORT_SCORE: float = float(
        os.getenv("MIN_SUPPORT_SCORE", "0.10")
    )

    # AI Provider
    AI_PROVIDER: str = os.getenv(
        "AI_PROVIDER",
        os.getenv("LLM_PROVIDER", "auto"),
    ).lower()

    GEMINI_API_KEY: str | None = (
        os.getenv("GEMINI_API_KEY")
        or os.getenv("GOOGLE_API_KEY")
        or None
    )

    GEMINI_CHAT_MODEL: str = os.getenv(
        "GEMINI_CHAT_MODEL",
        os.getenv("LLM_MODEL", "gemini-2.0-flash-lite"),
    )

    GEMINI_EMBEDDING_MODEL: str = os.getenv(
        "GEMINI_EMBEDDING_MODEL",
        "gemini-embedding-001",
    )

    ENABLE_WEB_FALLBACK: bool = os.getenv(
        "ENABLE_WEB_FALLBACK", "true"
    ).lower() in ("1", "true", "yes")

    GEMINI_NATIVE_WEB_SEARCH: bool = os.getenv(
        "GEMINI_NATIVE_WEB_SEARCH", "false"
    ).lower() in ("1", "true", "yes")

    # Demo account
    SEED_DEMO_USER: bool = os.getenv(
        "SEED_DEMO_USER", "true"
    ).lower() in ("1", "true", "yes")

    DEMO_USER_EMAIL: str = os.getenv(
        "DEMO_USER_EMAIL",
        "consultant@hyundai-demo.local",
    )

    DEMO_USER_PASSWORD: str = os.getenv(
        "DEMO_USER_PASSWORD",
        "Hyundai@2026",
    )

    DEMO_USER_NAME: str = os.getenv(
        "DEMO_USER_NAME",
        "Showroom Consultant",
    )

    # CORS origins
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            (
                "http://localhost:5173,"
                "http://127.0.0.1:5173,"
                "http://localhost:8000,"
                "http://127.0.0.1:8000"
            ),
        ).split(",")
        if origin.strip()
    ]

    AUTO_SEED_BROCHURES: bool = os.getenv(
        "AUTO_SEED_BROCHURES", "true"
    ).lower() in ("1", "true", "yes")

    # Helper methods
    def smtp_configured(self) -> bool:
        return bool(
            self.SMTP_HOST
            and self.SMTP_PORT
            and self.SMTP_EMAIL
            and self.SMTP_APP_PASSWORD
        )

    def active_chat_provider(self) -> str:
        if self.AI_PROVIDER == "extractive":
            return "extractive"

        if self.AI_PROVIDER in ("gemini", "auto"):
            return (
                "gemini"
                if self.GEMINI_API_KEY
                else "extractive"
            )

        return "extractive"

    def active_embedding_provider(self) -> str:
        if self.AI_PROVIDER == "extractive":
            return "tfidf"

        if self.AI_PROVIDER in ("gemini", "auto"):
            if self.GEMINI_API_KEY:
                return "gemini"

        return "tfidf"


# Create the settings object without writing to the filesystem.
settings = Settings()


def initialize_storage() -> None:
    """
    Initialize writable storage directories.

    This must be called during application startup,
    not while importing this configuration module.
    """

    directories = (
        settings.DATA_DIR,
        settings.UPLOAD_DIR,
    )

    for directory in directories:
        directory.mkdir(
            parents=True,
            exist_ok=True,
        )
