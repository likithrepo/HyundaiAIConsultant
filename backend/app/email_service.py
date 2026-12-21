"""Gmail SMTP email delivery service for OTP verification and password reset links."""

from __future__ import annotations

import logging
import smtplib
import ssl
from email.message import EmailMessage

from .config import settings

logger = logging.getLogger(__name__)


class EmailDeliveryError(RuntimeError):
    """Raised when SMTP is not configured or fails to deliver an email."""


def _send_email(to_email: str, subject: str, plain_body: str, html_body: str) -> None:
    if not settings.smtp_configured():
        raise EmailDeliveryError(
            "Gmail SMTP is not configured. Set SMTP_EMAIL and SMTP_APP_PASSWORD (Google App Password) "
            "in your backend .env file to send verification and reset emails."
        )

    msg = EmailMessage()
    msg["From"] = f"{settings.APP_NAME} <{settings.SMTP_EMAIL}>"
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    try:
        if int(settings.SMTP_PORT) == 465:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, int(settings.SMTP_PORT), context=context, timeout=20) as server:
                server.login(settings.SMTP_EMAIL, settings.SMTP_APP_PASSWORD)
                server.send_message(msg)
        else:
            with smtplib.SMTP(settings.SMTP_HOST, int(settings.SMTP_PORT), timeout=20) as server:
                server.ehlo()
                server.starttls(context=context)
                server.ehlo()
                server.login(settings.SMTP_EMAIL, settings.SMTP_APP_PASSWORD)
                server.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        logger.error("SMTP authentication failed for %s", settings.SMTP_EMAIL)
        raise EmailDeliveryError(
            "Gmail SMTP authentication failed. Verify SMTP_EMAIL and use a 16-character Google App Password "
            "(not your regular Gmail password)."
        ) from exc
    except Exception as exc:
        logger.error("SMTP email delivery failed: %s", exc)
        raise EmailDeliveryError(f"Failed to send email via Gmail SMTP: {exc}") from exc


def send_otp_verification_email(to_email: str, full_name: str, otp_code: str) -> None:
    """Send a branded 6-digit OTP email for account verification."""
    subject = "Verify Your Email - Hyundai Intelligence"
    greeting = full_name.strip().split()[0] if full_name.strip() else "there"

    plain_body = (
        f"Hello {greeting},\n\n"
        f"Thank you for registering with {settings.APP_NAME}.\n\n"
        f"Your 6-digit verification code (OTP) is:\n\n"
        f"    {otp_code}\n\n"
        f"This code expires in {settings.OTP_EXPIRE_MINUTES} minutes and can only be used once.\n\n"
        "Security notice: Never share this code with anyone. Hyundai Intelligence will never ask for it outside the verification screen.\n\n"
        "If you did not create this account, you can safely ignore this email.\n\n"
        f"— {settings.APP_NAME} (Independent Project)"
    )

    html_body = f"""
    <!doctype html>
    <html>
      <body style="margin:0;padding:24px;background:#F4F6F9;font-family:'Segoe UI',Arial,sans-serif;color:#1E293B;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:linear-gradient(135deg,#061325,#002C5F);padding:24px 28px;color:#FFFFFF;">
              <p style="margin:0;font-size:12px;letter-spacing:2px;font-weight:700;color:#4CC9E6;text-transform:uppercase;">HYUNDAI INTELLIGENCE</p>
              <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">Verify Your Email Address</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px;font-size:15px;">Hello <strong>{greeting}</strong>,</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                Use the six-digit one-time passcode below to verify your email address and activate your Hyundai Intelligence account.
              </p>
              <div style="text-align:center;background:#EAF5F9;border:1px solid #BCE3F0;border-radius:12px;padding:18px;margin:0 0 20px;">
                <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#002C5F;font-family:Consolas,monospace;">{otp_code}</span>
              </div>
              <p style="margin:0 0 10px;font-size:13px;color:#334155;">
                ⏱ This code expires in <strong>{settings.OTP_EXPIRE_MINUTES} minutes</strong> and can only be used once.
              </p>
              <p style="margin:0 0 18px;font-size:12px;line-height:1.5;color:#64748B;background:#F8FAFC;padding:12px;border-radius:8px;border-left:3px solid #007FA8;">
                <strong>Security Warning:</strong> Never share this OTP with anyone. Our team will never ask you for this code by phone, email, or chat.
              </p>
              <p style="margin:0;font-size:12px;color:#94A3B8;">
                If you did not request this account, please ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 28px;font-size:11px;color:#94A3B8;text-align:center;">
              Hyundai Intelligence — Independent Automotive RAG Project (not affiliated with Hyundai Motor Company)
            </td>
          </tr>
        </table>
      </body>
    </html>
    """
    _send_email(to_email, subject, plain_body, html_body)


def send_password_reset_email(to_email: str, full_name: str, reset_link: str) -> None:
    """Send a password reset link email via Gmail SMTP."""
    subject = "Reset Your Password - Hyundai Intelligence"
    greeting = full_name.strip().split()[0] if full_name.strip() else "there"

    plain_body = (
        f"Hello {greeting},\n\n"
        f"We received a request to reset the password for your {settings.APP_NAME} account.\n\n"
        f"Open the link below within {settings.RESET_TOKEN_EXPIRE_MINUTES} minutes to choose a new password:\n\n"
        f"{reset_link}\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n\n"
        f"— {settings.APP_NAME}"
    )

    html_body = f"""
    <!doctype html>
    <html>
      <body style="margin:0;padding:24px;background:#F4F6F9;font-family:'Segoe UI',Arial,sans-serif;color:#1E293B;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:linear-gradient(135deg,#061325,#002C5F);padding:24px 28px;color:#FFFFFF;">
              <p style="margin:0;font-size:12px;letter-spacing:2px;font-weight:700;color:#4CC9E6;text-transform:uppercase;">HYUNDAI INTELLIGENCE</p>
              <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">Password Reset Request</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px;font-size:15px;">Hello <strong>{greeting}</strong>,</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                Click the button below to reset your password. This link is single-use and expires in <strong>{settings.RESET_TOKEN_EXPIRE_MINUTES} minutes</strong>.
              </p>
              <p style="margin:0 0 22px;text-align:center;">
                <a href="{reset_link}" style="display:inline-block;background:#002C5F;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:10px;">
                  Reset Password
                </a>
              </p>
              <p style="margin:0 0 12px;font-size:12px;color:#64748B;word-break:break-all;">
                Or copy this link: {reset_link}
              </p>
              <p style="margin:0;font-size:12px;color:#94A3B8;">
                If you did not request a password reset, you can safely ignore this email.
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>
    """
    _send_email(to_email, subject, plain_body, html_body)
