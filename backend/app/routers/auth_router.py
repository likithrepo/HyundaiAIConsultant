"""Authentication routes: register, Gmail OTP verification, resend, login, refresh, logout, forgot/reset password."""

from __future__ import annotations

import logging
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from ..auth import (
    consume_and_rotate_refresh_session,
    create_access_token,
    create_refresh_session,
    generate_otp_code,
    get_current_user,
    hash_password,
    hash_secret_value,
    revoke_all_user_sessions,
    revoke_refresh_token,
    validate_password_strength,
    verify_password,
    verify_secret_value,
)
from ..config import settings
from ..database import db_session, log_audit, utc_now_iso
from ..email_service import EmailDeliveryError, send_otp_verification_email, send_password_reset_email
from ..mongo_store import find_user_by_email, sync_user_record
from ..models import (
    AuthResponse,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    RegisterResponse,
    ResendOtpRequest,
    ResetPasswordRequest,
    UserResponse,
    VerifyEmailRequest,
)

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Authentication"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _set_auth_cookies(response: Response, access_token: str, access_exp: int, refresh_token: str | None = None, refresh_exp: int = 0) -> None:
    is_prod = settings.APP_ENV == "production"
    response.set_cookie(
        key="hyundai_auth_token",
        value=access_token,
        max_age=access_exp,
        httponly=True,
        samesite="lax",
        secure=is_prod,
        path="/",
    )
    if refresh_token:
        response.set_cookie(
            key="hyundai_refresh_token",
            value=refresh_token,
            max_age=refresh_exp,
            httponly=True,
            samesite="lax",
            secure=is_prod,
            path="/",
        )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key="hyundai_auth_token", path="/")
    response.delete_cookie(key="hyundai_refresh_token", path="/")


def _issue_otp_for_user(user_id: str, email: str, full_name: str, enforce_cooldown: bool = True) -> None:
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    hour_ago_iso = (now_dt - timedelta(hours=1)).isoformat()

    with db_session() as conn:
        recent_count = int(
            conn.execute(
                "SELECT COUNT(*) FROM email_verifications WHERE user_id = ? AND created_at >= ?",
                (user_id, hour_ago_iso),
            ).fetchone()[0]
        )
        if recent_count >= settings.OTP_MAX_PER_HOUR:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many OTP requests in the past hour. Please wait and try again later.",
            )

        latest = conn.execute(
            "SELECT resend_available_at FROM email_verifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
            (user_id,),
        ).fetchone()
        if enforce_cooldown and latest and latest["resend_available_at"]:
            resend_dt = datetime.fromisoformat(latest["resend_available_at"])
            if resend_dt > now_dt:
                wait_s = max(1, int((resend_dt - now_dt).total_seconds()))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Please wait {wait_s} seconds before requesting a new OTP.",
                )

        # Invalidate all previously unused OTPs for this user
        conn.execute(
            "UPDATE email_verifications SET is_used = 1 WHERE user_id = ? AND is_used = 0",
            (user_id,),
        )

        otp_code = generate_otp_code()
        expires_at = (now_dt + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)).isoformat()
        resend_at = (now_dt + timedelta(seconds=settings.OTP_RESEND_COOLDOWN_SECONDS)).isoformat()
        verif_id = str(uuid.uuid4())

        conn.execute(
            """
            INSERT INTO email_verifications (
                id, user_id, otp_hash, expires_at, attempts, resend_available_at, is_used, created_at
            ) VALUES (?, ?, ?, ?, 0, ?, 0, ?)
            """,
            (verif_id, user_id, hash_secret_value(otp_code), expires_at, resend_at, now_iso),
        )

    # Attempt real Gmail SMTP delivery; if it fails, invalidate the OTP and report honestly
    try:
        send_otp_verification_email(email, full_name, otp_code)
    except EmailDeliveryError:
        with db_session() as conn:
            conn.execute("UPDATE email_verifications SET is_used = 1 WHERE id = ?", (verif_id,))
        raise


def _user_row_to_resp(row: Any) -> UserResponse:
    return UserResponse(
        id=row["id"],
        email=row["email"],
        full_name=row["full_name"],
        role=row["role"],
        is_verified=bool(row["is_verified"]),
        created_at=row["created_at"],
        updated_at=row["updated_at"] if "updated_at" in row.keys() else None,
        last_login_at=row["last_login_at"] if "last_login_at" in row.keys() else None,
    )


def _register_impl(payload: RegisterRequest) -> RegisterResponse:
    email = payload.email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    full_name = payload.full_name.strip()
    if len(full_name) < 2:
        raise HTTPException(status_code=400, detail="Full name must be at least 2 characters.")
    if payload.confirm_password is not None and payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")
    pw_err = validate_password_strength(payload.password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    user_id = str(uuid.uuid4())
    now = utc_now_iso()
    pw_hash = hash_password(payload.password)

    with db_session() as conn:
        existing = conn.execute("SELECT id, is_verified FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists. Please sign in or verify your email.",
            )
        conn.execute(
            """
            INSERT INTO users (id, email, full_name, role, password_hash, is_verified, is_active, created_at, updated_at)
            VALUES (?, ?, ?, 'consultant', ?, 0, 1, ?, ?)
            """,
            (user_id, email, full_name, pw_hash, now, now),
        )
        new_user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    sync_user_record(new_user_row)
    log_audit(user_id, "user_registered", "user", user_id, {"email": email})

    try:
        _issue_otp_for_user(user_id, email, full_name, enforce_cooldown=False)
        email_sent = True
        msg = f"Account created! A 6-digit verification code has been sent to {email}."
    except EmailDeliveryError as exc:
        email_sent = False
        msg = f"Account created, but verification email could not be sent: {exc}"

    return RegisterResponse(
        status="pending_verification",
        email=email,
        requires_verification=True,
        email_sent=email_sent,
        resend_cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        message=msg,
    )


def _verify_email_impl(payload: VerifyEmailRequest, response: Response) -> AuthResponse:
    email = payload.email.strip().lower()
    otp_input = payload.otp.strip()
    if not re.fullmatch(r"\d{6}", otp_input):
        raise HTTPException(status_code=400, detail="OTP must be a 6-digit number.")

    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()

    with db_session() as conn:
        user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="No account found for that email address.")
        if user["is_verified"]:
            raise HTTPException(status_code=400, detail="Email is already verified. Please sign in.")

        verif = conn.execute(
            "SELECT * FROM email_verifications WHERE user_id = ? AND is_used = 0 ORDER BY created_at DESC LIMIT 1",
            (user["id"],),
        ).fetchone()
        if not verif:
            raise HTTPException(status_code=400, detail="No active OTP found. Please request a new verification code.")
        if datetime.fromisoformat(verif["expires_at"]) < now_dt:
            conn.execute("UPDATE email_verifications SET is_used = 1 WHERE id = ?", (verif["id"],))
            raise HTTPException(status_code=400, detail="This OTP has expired. Please request a new code.")
        if int(verif["attempts"]) >= settings.OTP_MAX_ATTEMPTS:
            conn.execute("UPDATE email_verifications SET is_used = 1 WHERE id = ?", (verif["id"],))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Maximum verification attempts exceeded. Please request a new OTP.",
            )

        if not verify_secret_value(otp_input, verif["otp_hash"]):
            new_attempts = int(verif["attempts"]) + 1
            mark_used = 1 if new_attempts >= settings.OTP_MAX_ATTEMPTS else 0
            conn.execute(
                "UPDATE email_verifications SET attempts = ?, is_used = ? WHERE id = ?",
                (new_attempts, mark_used, verif["id"]),
            )
            remaining = max(0, settings.OTP_MAX_ATTEMPTS - new_attempts)
            detail = (
                "Invalid OTP. Maximum attempts reached; please request a new code."
                if remaining == 0
                else f"Invalid OTP code. {remaining} attempt(s) remaining."
            )
            raise HTTPException(status_code=400, detail=detail)

        conn.execute(
            "UPDATE email_verifications SET is_used = 1, verified_at = ? WHERE id = ?",
            (now_iso, verif["id"]),
        )
        conn.execute(
            "UPDATE users SET is_verified = 1, updated_at = ?, last_login_at = ? WHERE id = ?",
            (now_iso, now_iso, user["id"]),
        )
        verified_user = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()

    sync_user_record(verified_user)
    log_audit(user["id"], "email_verified", "user", user["id"])
    access_token, access_exp = create_access_token(user["id"], user["email"], user["role"])
    refresh_token, refresh_exp = create_refresh_session(user["id"])
    _set_auth_cookies(response, access_token, access_exp, refresh_token, refresh_exp)
    return AuthResponse(access_token=access_token, expires_in=access_exp, user=_user_row_to_resp(verified_user))


def _resend_otp_impl(payload: ResendOtpRequest) -> dict[str, Any]:
    email = payload.email.strip().lower()
    with db_session() as conn:
        user = conn.execute("SELECT id, email, full_name, is_verified FROM users WHERE email = ?", (email,)).fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="No account found for that email address.")
    if user["is_verified"]:
        raise HTTPException(status_code=400, detail="This email is already verified. Please sign in.")

    try:
        _issue_otp_for_user(user["id"], user["email"], user["full_name"], enforce_cooldown=True)
    except EmailDeliveryError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    log_audit(user["id"], "otp_resent", "user", user["id"])
    return {
        "status": "otp_sent",
        "email": user["email"],
        "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
        "message": f"A new 6-digit verification code was sent to {user['email']}.",
    }


def _login_impl(payload: LoginRequest, response: Response) -> AuthResponse:
    email = payload.email.strip().lower()
    with db_session() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        # Re-hydrate registered user from MongoDB Atlas after a serverless cold start
        if not row:
            mongo_user = find_user_by_email(email)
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
                row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()

    if not row or not row["is_active"] or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    if not row["is_verified"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="EMAIL_NOT_VERIFIED: Please verify your email with the 6-digit OTP before signing in.",
        )

    now = utc_now_iso()
    with db_session() as conn:
        conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now, row["id"]))
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()

    sync_user_record(updated)
    access_token, access_exp = create_access_token(row["id"], row["email"], row["role"])
    refresh_token, refresh_exp = create_refresh_session(row["id"])
    _set_auth_cookies(response, access_token, access_exp, refresh_token, refresh_exp)
    log_audit(row["id"], "user_login", "user", row["id"])
    return AuthResponse(access_token=access_token, expires_in=access_exp, user=_user_row_to_resp(updated))


def _forgot_password_impl(payload: ForgotPasswordRequest) -> dict[str, Any]:
    email = payload.email.strip().lower()
    if email == settings.DEMO_USER_EMAIL.strip().lower() or email.endswith(".local"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Password reset is disabled for the demo account. Only email-registered accounts can reset their password.",
        )
    generic_msg = "If an account with that email exists, a password reset link has been sent."

    with db_session() as conn:
        user = conn.execute("SELECT id, email, full_name, is_active FROM users WHERE email = ?", (email,)).fetchone()
        if not user or not user["is_active"]:
            return {"status": "ok", "email_sent": True, "message": generic_msg}

        raw_token = secrets.token_urlsafe(32)
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=settings.RESET_TOKEN_EXPIRE_MINUTES)).isoformat()
        conn.execute("UPDATE password_reset_tokens SET is_used = 1 WHERE user_id = ? AND is_used = 0", (user["id"],))
        conn.execute(
            """
            INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, is_used, created_at)
            VALUES (?, ?, ?, ?, 0, ?)
            """,
            (str(uuid.uuid4()), user["id"], hash_secret_value(raw_token), expires_at, utc_now_iso()),
        )

    reset_link = f"{settings.FRONTEND_URL}/reset-password?token={raw_token}"
    try:
        send_password_reset_email(user["email"], user["full_name"], reset_link)
        log_audit(user["id"], "password_reset_requested", "user", user["id"])
        return {"status": "ok", "email_sent": True, "message": generic_msg}
    except EmailDeliveryError as exc:
        logger.warning("Password reset SMTP delivery failed: %s", exc)
        return {"status": "smtp_error", "email_sent": False, "message": str(exc)}


def _reset_password_impl(payload: ResetPasswordRequest) -> dict[str, str]:
    pw_err = validate_password_strength(payload.new_password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    token_hash = hash_secret_value(payload.token.strip())
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()

    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM password_reset_tokens WHERE token_hash = ? AND is_used = 0",
            (token_hash,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=400, detail="Invalid or already used password reset token.")
        target_user = conn.execute("SELECT email FROM users WHERE id = ?", (row["user_id"],)).fetchone()
        if target_user and (
            target_user["email"].strip().lower() == settings.DEMO_USER_EMAIL.strip().lower()
            or target_user["email"].strip().lower().endswith(".local")
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Password reset is disabled for the demo account.",
            )
        if datetime.fromisoformat(row["expires_at"]) < now_dt:
            conn.execute("UPDATE password_reset_tokens SET is_used = 1 WHERE id = ?", (row["id"],))
            raise HTTPException(status_code=400, detail="Password reset token has expired.")

        conn.execute(
            "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
            (hash_password(payload.new_password), now_iso, row["user_id"]),
        )
        conn.execute(
            "UPDATE password_reset_tokens SET is_used = 1, used_at = ? WHERE id = ?",
            (now_iso, row["id"]),
        )
        reset_user_row = conn.execute("SELECT * FROM users WHERE id = ?", (row["user_id"],)).fetchone()

    sync_user_record(reset_user_row)
    revoke_all_user_sessions(row["user_id"])
    log_audit(row["user_id"], "password_reset_completed", "user", row["user_id"])
    return {"status": "password_updated", "message": "Your password has been reset. Please sign in with your new password."}


# Register both /api/v1/auth/* and /api/auth/* aliases for seamless compatibility
for _prefix in ("/api/v1/auth", "/api/auth"):
    @router.post(f"{_prefix}/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
    def register(payload: RegisterRequest) -> RegisterResponse:
        return _register_impl(payload)

    @router.post(f"{_prefix}/verify-email", response_model=AuthResponse)
    def verify_email(payload: VerifyEmailRequest, response: Response) -> AuthResponse:
        return _verify_email_impl(payload, response)

    @router.post(f"{_prefix}/resend-otp")
    def resend_otp(payload: ResendOtpRequest) -> dict[str, Any]:
        return _resend_otp_impl(payload)

    @router.post(f"{_prefix}/login", response_model=AuthResponse)
    def login(payload: LoginRequest, response: Response) -> AuthResponse:
        return _login_impl(payload, response)

    @router.post(f"{_prefix}/refresh", response_model=AuthResponse)
    def refresh(request: Request, response: Response) -> AuthResponse:
        raw_refresh = request.cookies.get("hyundai_refresh_token")
        if not raw_refresh:
            raise HTTPException(status_code=401, detail="No refresh token cookie present.")
        user, new_refresh, refresh_exp = consume_and_rotate_refresh_session(raw_refresh)
        access_token, access_exp = create_access_token(user["id"], user["email"], user["role"])
        _set_auth_cookies(response, access_token, access_exp, new_refresh, refresh_exp)
        return AuthResponse(access_token=access_token, expires_in=access_exp, user=_user_row_to_resp(user))

    @router.post(f"{_prefix}/logout")
    def logout(request: Request, response: Response) -> dict[str, str]:
        revoke_refresh_token(request.cookies.get("hyundai_refresh_token"))
        _clear_auth_cookies(response)
        return {"status": "signed_out"}

    @router.post(f"{_prefix}/logout-all")
    def logout_all(response: Response, current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, str]:
        revoke_all_user_sessions(current_user["id"])
        _clear_auth_cookies(response)
        log_audit(current_user["id"], "logout_all_sessions", "user", current_user["id"])
        return {"status": "all_sessions_revoked"}

    @router.post(f"{_prefix}/forgot-password")
    def forgot_password(payload: ForgotPasswordRequest) -> dict[str, Any]:
        return _forgot_password_impl(payload)

    @router.post(f"{_prefix}/reset-password")
    def reset_password(payload: ResetPasswordRequest) -> dict[str, str]:
        return _reset_password_impl(payload)

    @router.get(f"{_prefix}/me", response_model=UserResponse)
    def me(current_user: dict[str, Any] = Depends(get_current_user)) -> UserResponse:
        return UserResponse(
            id=current_user["id"],
            email=current_user["email"],
            full_name=current_user["full_name"],
            role=current_user["role"],
            is_verified=bool(current_user.get("is_verified", True)),
            created_at=current_user["created_at"],
            updated_at=current_user.get("updated_at"),
            last_login_at=current_user.get("last_login_at"),
        )

    @router.get(f"{_prefix}/config")
    def auth_public_config() -> dict[str, Any]:
        return {
            "app_name": settings.APP_NAME,
            "smtp_configured": settings.smtp_configured(),
            "otp_expire_minutes": settings.OTP_EXPIRE_MINUTES,
            "otp_resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
            "demo_login_enabled": settings.SEED_DEMO_USER,
            "demo_email": settings.DEMO_USER_EMAIL if settings.SEED_DEMO_USER else None,
            "demo_password": settings.DEMO_USER_PASSWORD if settings.SEED_DEMO_USER and settings.APP_ENV != "production" else None,
        }
