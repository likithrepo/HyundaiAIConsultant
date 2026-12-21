"""Secure password hashing (scrypt), HS256 JWTs, refresh sessions, OTP & token hashing."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import settings
from .database import db_session, utc_now_iso
from .mongo_store import find_user_by_email, find_user_by_id, sync_user_record

bearer_scheme = HTTPBearer(auto_error=False)

_SECRET_FILE = settings.DATA_DIR / ".jwt_secret"


def _get_secret_key() -> bytes:
    if not settings._USING_EPHEMERAL_SECRET:
        return settings.SECRET_KEY.encode("utf-8")
    if _SECRET_FILE.exists():
        return _SECRET_FILE.read_text(encoding="utf-8").strip().encode("utf-8")
    secret = secrets.token_urlsafe(48)
    _SECRET_FILE.write_text(secret, encoding="utf-8")
    return secret.encode("utf-8")


def hash_password(password: str) -> str:
    """Hash a plaintext password using memory-hard scrypt with per-user random salt."""
    salt = secrets.token_bytes(16)
    n, r, p = 2**14, 8, 1
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=32)
    return f"scrypt${n}${r}${p}${base64.b64encode(salt).decode()}${base64.b64encode(derived).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against its stored scrypt hash in constant time."""
    try:
        scheme, n_s, r_s, p_s, salt_b64, hash_b64 = stored_hash.split("$")
        if scheme != "scrypt":
            return False
        salt = base64.b64decode(salt_b64.encode())
        expected = base64.b64decode(hash_b64.encode())
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=int(n_s),
            r=int(r_s),
            p=int(p_s),
            dklen=len(expected),
        )
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def validate_password_strength(password: str) -> str | None:
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if not re.search(r"[A-Z]", password):
        return "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return "Password must include at least one lowercase letter."
    if not re.search(r"\d", password):
        return "Password must include at least one number."
    return None


def generate_otp_code() -> str:
    """Cryptographically secure 6-digit numeric OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_secret_value(value: str) -> str:
    """HMAC-SHA256 hash used to store OTPs, refresh tokens, and reset tokens safely."""
    return hmac.new(_get_secret_key(), value.encode("utf-8"), hashlib.sha256).hexdigest()


def verify_secret_value(value: str, stored_hex: str) -> bool:
    actual = hash_secret_value(value)
    return hmac.compare_digest(actual, stored_hex)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def create_access_token(user_id: str, email: str, role: str = "consultant") -> tuple[str, int]:
    expires_in = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "typ": "access",
        "iat": now,
        "exp": now + expires_in,
        "jti": uuid.uuid4().hex,
    }
    signing_input = (
        f"{_b64url_encode(json.dumps(header, separators=(',', ':')).encode())}."
        f"{_b64url_encode(json.dumps(payload, separators=(',', ':')).encode())}"
    )
    signature = hmac.new(_get_secret_key(), signing_input.encode("ascii"), hashlib.sha256).digest()
    return f"{signing_input}.{_b64url_encode(signature)}", expires_in


def decode_access_token(token: str) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Malformed token")
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_get_secret_key(), signing_input, hashlib.sha256).digest()
    actual_sig = _b64url_decode(sig_b64)
    if not hmac.compare_digest(actual_sig, expected_sig):
        raise ValueError("Invalid token signature")
    payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    if int(payload.get("exp", 0)) < int(time.time()):
        raise ValueError("Token has expired")
    return payload


def create_refresh_session(user_id: str) -> tuple[str, int]:
    raw_token = secrets.token_urlsafe(48)
    max_age = settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400
    expires_at = (datetime.now(timezone.utc) + timedelta(seconds=max_age)).isoformat()
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO refresh_sessions (id, user_id, token_hash, expires_at, revoked, created_at)
            VALUES (?, ?, ?, ?, 0, ?)
            """,
            (str(uuid.uuid4()), user_id, hash_secret_value(raw_token), expires_at, utc_now_iso()),
        )
    return raw_token, max_age


def consume_and_rotate_refresh_session(raw_token: str) -> tuple[dict[str, Any], str, int]:
    token_hash = hash_secret_value(raw_token)
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM refresh_sessions WHERE token_hash = ? AND revoked = 0",
            (token_hash,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked refresh session.")
        if datetime.fromisoformat(row["expires_at"]) < datetime.now(timezone.utc):
            conn.execute("UPDATE refresh_sessions SET revoked = 1 WHERE id = ?", (row["id"],))
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh session has expired.")
        user = conn.execute(
            "SELECT id, email, full_name, role, is_verified, is_active, created_at, updated_at, last_login_at FROM users WHERE id = ?",
            (row["user_id"],),
        ).fetchone()
        if not user or not user["is_active"] or not user["is_verified"]:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account unavailable or unverified.")
        conn.execute("UPDATE refresh_sessions SET revoked = 1 WHERE id = ?", (row["id"],))

    new_refresh, max_age = create_refresh_session(user["id"])
    return dict(user), new_refresh, max_age


def revoke_refresh_token(raw_token: str | None) -> None:
    if not raw_token:
        return
    with db_session() as conn:
        conn.execute("UPDATE refresh_sessions SET revoked = 1 WHERE token_hash = ?", (hash_secret_value(raw_token),))


def revoke_all_user_sessions(user_id: str) -> None:
    with db_session() as conn:
        conn.execute("UPDATE refresh_sessions SET revoked = 1 WHERE user_id = ?", (user_id,))


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any]:
    token: str | None = None
    if credentials and credentials.scheme.lower() == "bearer":
        token = credentials.credentials
    elif request.cookies.get("hyundai_auth_token"):
        token = request.cookies.get("hyundai_auth_token")

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in to access this resource.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = decode_access_token(token)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired session: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user_id = payload.get("sub")
    token_email = (payload.get("email") or "").strip().lower()
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload.")

    with db_session() as conn:
        row = conn.execute(
            """
            SELECT id, email, full_name, role, is_verified, is_active, created_at, updated_at, last_login_at
            FROM users WHERE id = ?
            """,
            (user_id,),
        ).fetchone()

        # Serverless cold-start fallback 1: match by email in local SQLite (handles re-seeded demo UUIDs)
        if not row and token_email:
            row = conn.execute(
                """
                SELECT id, email, full_name, role, is_verified, is_active, created_at, updated_at, last_login_at
                FROM users WHERE LOWER(email) = LOWER(?)
                """,
                (token_email,),
            ).fetchone()

        # Serverless cold-start fallback 2: hydrate persisted user account from MongoDB Atlas
        if not row:
            mongo_user = (
                find_user_by_email(token_email)
                if token_email
                else find_user_by_id(user_id)
            )
            if not mongo_user and token_email:
                mongo_user = find_user_by_id(user_id)
            if mongo_user and mongo_user.get("password_hash"):
                conn.execute(
                    """
                    INSERT OR IGNORE INTO users (
                        id, email, full_name, role, password_hash, is_verified, is_active, created_at, updated_at, last_login_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        mongo_user["id"],
                        mongo_user["email"],
                        mongo_user["full_name"],
                        mongo_user["role"],
                        mongo_user["password_hash"],
                        mongo_user["is_verified"],
                        mongo_user["is_active"],
                        mongo_user["created_at"],
                        mongo_user["updated_at"],
                        mongo_user["last_login_at"],
                    ),
                )
                row = conn.execute(
                    """
                    SELECT id, email, full_name, role, is_verified, is_active, created_at, updated_at, last_login_at
                    FROM users WHERE LOWER(email) = LOWER(?)
                    """,
                    (mongo_user["email"],),
                ).fetchone()

    if not row or not row["is_active"]:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account not found or inactive.")
    if not row["is_verified"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email address is not verified. Please verify your email with the 6-digit OTP.",
        )

    return dict(row)


def seed_demo_user() -> None:
    """Create the verified demo consultant account if enabled and missing."""
    if not settings.SEED_DEMO_USER:
        return
    with db_session() as conn:
        existing = conn.execute("SELECT * FROM users WHERE email = ?", (settings.DEMO_USER_EMAIL,)).fetchone()
        if existing:
            conn.execute("UPDATE users SET is_verified = 1 WHERE id = ?", (existing["id"],))
            row = conn.execute("SELECT * FROM users WHERE id = ?", (existing["id"],)).fetchone()
        else:
            now = utc_now_iso()
            demo_email = settings.DEMO_USER_EMAIL.strip().lower()
            # Deterministic UUID so demo JWTs stay valid across Vercel serverless cold starts
            demo_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, f"hyundai-intelligence:{demo_email}"))
            conn.execute(
                """
                INSERT INTO users (id, email, full_name, role, password_hash, is_verified, is_active, created_at, updated_at)
                VALUES (?, ?, ?, 'consultant', ?, 1, 1, ?, ?)
                """,
                (
                    demo_id,
                    demo_email,
                    settings.DEMO_USER_NAME,
                    hash_password(settings.DEMO_USER_PASSWORD),
                    now,
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (demo_id,)).fetchone()
    if row:
        sync_user_record(row)
