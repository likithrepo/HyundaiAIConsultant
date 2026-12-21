"""Database layer (SQLite WAL + FTS5 locally, PostgreSQL DDL migration included for prod)."""

from __future__ import annotations

import json
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from .config import settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    path = db_path or settings.DATABASE_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), timeout=30.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    return conn


@contextmanager
def db_session(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = {r[1] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db(db_path: Path | None = None) -> None:
    """Initialize schema idempotently and safely migrate existing local DBs."""
    with db_session(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL COLLATE NOCASE,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'consultant',
                password_hash TEXT NOT NULL,
                is_verified INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                updated_at TEXT,
                last_login_at TEXT
            );

            CREATE TABLE IF NOT EXISTS email_verifications (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                otp_hash TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                resend_available_at TEXT NOT NULL,
                is_used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                verified_at TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_email_verif_user ON email_verifications(user_id, created_at DESC);

            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                token_hash TEXT UNIQUE NOT NULL,
                expires_at TEXT NOT NULL,
                is_used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                used_at TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS refresh_sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                token_hash TEXT UNIQUE NOT NULL,
                expires_at TEXT NOT NULL,
                revoked INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_preferences (
                user_id TEXT PRIMARY KEY,
                theme TEXT NOT NULL DEFAULT 'light',
                default_compare_categories TEXT,
                include_citations INTEGER NOT NULL DEFAULT 1,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                owner_id TEXT,
                file_name TEXT NOT NULL,
                stored_name TEXT NOT NULL,
                vehicle_model TEXT NOT NULL,
                vehicle_category TEXT,
                model_year TEXT,
                document_type TEXT NOT NULL DEFAULT 'brochure',
                source_type TEXT NOT NULL DEFAULT 'uploaded_pdf',
                source_url TEXT,
                is_public INTEGER NOT NULL DEFAULT 0,
                file_size_bytes INTEGER NOT NULL DEFAULT 0,
                sha256 TEXT,
                page_count INTEGER NOT NULL DEFAULT 0,
                chunk_count INTEGER NOT NULL DEFAULT 0,
                processing_status TEXT NOT NULL DEFAULT 'pending',
                processing_progress INTEGER NOT NULL DEFAULT 0,
                error_message TEXT,
                embedding_provider TEXT,
                summary TEXT,
                uploaded_at TEXT NOT NULL,
                processed_at TEXT,
                FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE INDEX IF NOT EXISTS idx_documents_model ON documents(vehicle_model);
            CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(processing_status);
            CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);

            CREATE TABLE IF NOT EXISTS document_chunks (
                id TEXT PRIMARY KEY,
                document_id TEXT NOT NULL,
                chunk_index INTEGER NOT NULL,
                vehicle_model TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                section_title TEXT,
                content TEXT NOT NULL,
                token_estimate INTEGER NOT NULL DEFAULT 0,
                embedding_json TEXT,
                embedding_model TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_chunks_document ON document_chunks(document_id);
            CREATE INDEX IF NOT EXISTS idx_chunks_model ON document_chunks(vehicle_model);

            CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
                chunk_id UNINDEXED,
                document_id UNINDEXED,
                vehicle_model,
                section_title,
                content,
                tokenize = 'porter unicode61'
            );

            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at DESC);

            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                citations_json TEXT,
                metadata_json TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at ASC);

            CREATE TABLE IF NOT EXISTS audit_logs (
                id TEXT PRIMARY KEY,
                user_id TEXT,
                action TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                resource_id TEXT,
                details_json TEXT,
                timestamp TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id, timestamp DESC);

            CREATE TABLE IF NOT EXISTS market_datasets (
                id TEXT PRIMARY KEY,
                file_name TEXT NOT NULL,
                uploaded_by TEXT,
                row_count INTEGER NOT NULL DEFAULT 0,
                unique_row_count INTEGER NOT NULL DEFAULT 0,
                duplicate_count INTEGER NOT NULL DEFAULT 0,
                zero_engine_count INTEGER NOT NULL DEFAULT 0,
                price_outlier_count INTEGER NOT NULL DEFAULT 0,
                mpg_anomaly_count INTEGER NOT NULL DEFAULT 0,
                whitespace_fixed_count INTEGER NOT NULL DEFAULT 0,
                currency TEXT NOT NULL DEFAULT 'GBP',
                uploaded_at TEXT NOT NULL,
                FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS market_listings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id TEXT NOT NULL,
                model TEXT NOT NULL,
                year INTEGER NOT NULL,
                price REAL NOT NULL,
                transmission TEXT NOT NULL,
                mileage INTEGER NOT NULL,
                fuel_type TEXT NOT NULL,
                tax REAL NOT NULL,
                mpg REAL NOT NULL,
                engine_size REAL NOT NULL,
                is_duplicate INTEGER NOT NULL DEFAULT 0,
                anomaly_flags TEXT,
                FOREIGN KEY (dataset_id) REFERENCES market_datasets(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_market_model ON market_listings(model);
            CREATE INDEX IF NOT EXISTS idx_market_year ON market_listings(year);
            CREATE INDEX IF NOT EXISTS idx_market_fuel ON market_listings(fuel_type);
            CREATE INDEX IF NOT EXISTS idx_market_price ON market_listings(price);
            """
        )

        # Safe column upgrades for existing local DBs created prior to v2 schema
        _ensure_column(conn, "users", "is_verified", "INTEGER NOT NULL DEFAULT 1")
        _ensure_column(conn, "users", "updated_at", "TEXT")
        _ensure_column(conn, "documents", "vehicle_category", "TEXT")
        _ensure_column(conn, "documents", "document_type", "TEXT NOT NULL DEFAULT 'brochure'")
        _ensure_column(conn, "documents", "is_public", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "documents", "processing_progress", "INTEGER NOT NULL DEFAULT 100")

        # Mark seeded reference brochures as explicitly public read-only resources
        conn.execute(
            "UPDATE documents SET is_public = 1 WHERE source_type IN ('verified_reference_pdf', 'market_summary_pdf')"
        )


def log_audit(
    user_id: str | None,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    details: dict | None = None,
) -> None:
    try:
        with db_session() as conn:
            conn.execute(
                """
                INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details_json, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    user_id,
                    action,
                    resource_type,
                    resource_id,
                    serialize_json(details),
                    utc_now_iso(),
                ),
            )
    except Exception:
        pass


def serialize_json(value: object | None) -> str | None:
    if value is None:
        return None
    return json.dumps(value, ensure_ascii=False)


def deserialize_json(raw: str | None, default: object = None) -> object:
    if not raw:
        return default
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return default
