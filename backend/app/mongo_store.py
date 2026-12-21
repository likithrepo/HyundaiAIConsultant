"""Optional MongoDB Atlas persistence mirror for Hyundai Intelligence user accounts."""

from __future__ import annotations

import logging
from typing import Any

from .config import settings
from .database import utc_now_iso

logger = logging.getLogger(__name__)

_client: Any = None
_collection: Any = None
_init_attempted = False


def mongo_configured() -> bool:
    return bool(settings.MONGODB_URI.strip())


def _get_collection() -> Any:
    """Lazily initialize MongoDB client & unique indexes. Returns None if unconfigured/unavailable."""
    global _client, _collection, _init_attempted
    if _collection is not None:
        return _collection
    if _init_attempted or not mongo_configured():
        return None
    _init_attempted = True
    try:
        from pymongo import MongoClient

        _client = MongoClient(settings.MONGODB_URI, serverSelectionTimeoutMS=6000)
        _client.admin.command("ping")
        db_name = settings.MONGODB_DB_NAME.strip()
        db = _client[db_name] if db_name else _client.get_default_database()
        coll = db[settings.MONGODB_USERS_COLLECTION]
        coll.create_index("user_id", unique=True)
        coll.create_index("email", unique=True)
        _collection = coll
        logger.info("Connected to MongoDB collection %s.%s", db.name, coll.name)
        return _collection
    except Exception as exc:
        logger.warning("MongoDB connection unavailable (continuing with SQLite): %s", exc)
        _client = None
        _collection = None
        return None


def sync_user_record(user_row: Any) -> bool:
    """
    Upsert a user record into MongoDB (`hyundai_users`).
    Stores `password_hash` (scrypt hash) — NEVER plaintext passwords.
    """
    coll = _get_collection()
    if coll is None or user_row is None:
        return False
    try:
        data = dict(user_row) if hasattr(user_row, "keys") else dict(user_row)
        doc = {
            "user_id": data["id"],
            "username": data["full_name"],
            "full_name": data["full_name"],
            "email": data["email"],
            "password_hash": data["password_hash"],
            "role": data.get("role", "consultant"),
            "is_verified": bool(data.get("is_verified", False)),
            "is_active": bool(data.get("is_active", True)),
            "created_at": data.get("created_at") or utc_now_iso(),
            "updated_at": data.get("updated_at") or utc_now_iso(),
            "last_login_at": data.get("last_login_at"),
            "source_app": "hyundai-intelligence",
        }
        coll.update_one(
            {"email": doc["email"]},
            {"$set": {k: v for k, v in doc.items() if k != "user_id"}, "$setOnInsert": {"user_id": doc["user_id"]}},
            upsert=True,
        )
        return True
    except Exception as exc:
        err_email = data.get("email", "?") if "data" in locals() else "?"
        logger.warning("Failed to sync user %s to MongoDB: %s", err_email, exc)
        return False


def _doc_to_user_dict(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    if not doc:
        return None
    return {
        "id": str(doc.get("user_id") or ""),
        "email": str(doc.get("email") or "").strip().lower(),
        "full_name": str(doc.get("full_name") or doc.get("username") or "Hyundai User"),
        "password_hash": str(doc.get("password_hash") or ""),
        "role": str(doc.get("role") or "consultant"),
        "is_verified": 1 if doc.get("is_verified", False) else 0,
        "is_active": 1 if doc.get("is_active", True) else 0,
        "created_at": str(doc.get("created_at") or utc_now_iso()),
        "updated_at": str(doc.get("updated_at") or utc_now_iso()),
        "last_login_at": doc.get("last_login_at"),
    }


def find_user_by_email(email: str) -> dict[str, Any] | None:
    """Fetch a persisted user account from MongoDB by email (for serverless cold-start hydration)."""
    coll = _get_collection()
    if coll is None or not email:
        return None
    try:
        doc = coll.find_one({"email": email.strip().lower()})
        return _doc_to_user_dict(doc)
    except Exception as exc:
        logger.warning("MongoDB lookup by email failed for %s: %s", email, exc)
        return None


def find_user_by_id(user_id: str) -> dict[str, Any] | None:
    """Fetch a persisted user account from MongoDB by user_id."""
    coll = _get_collection()
    if coll is None or not user_id:
        return None
    try:
        doc = coll.find_one({"user_id": user_id})
        return _doc_to_user_dict(doc)
    except Exception as exc:
        logger.warning("MongoDB lookup by id failed for %s: %s", user_id, exc)
        return None


def mongo_status() -> dict[str, Any]:
    """Safe health-check status without exposing credentials or URI."""
    if not mongo_configured():
        return {"configured": False, "connected": False, "collection": settings.MONGODB_USERS_COLLECTION}
    coll = _get_collection()
    return {
        "configured": True,
        "connected": coll is not None,
        "collection": settings.MONGODB_USERS_COLLECTION,
    }
