"""Comprehensive end-to-end tests: Auth, Gmail OTP, Password Reset, Isolation, PDF RAG, Vehicles, Settings & Market Data."""

from __future__ import annotations

import os
import re
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

# Point tests to an isolated temporary database/data dir BEFORE importing app modules
_TMP = tempfile.TemporaryDirectory()
os.environ["DATA_DIR"] = _TMP.name
os.environ["SQLITE_DB_PATH"] = str(Path(_TMP.name) / "test_hyundai_rag.db")
os.environ["AI_PROVIDER"] = "extractive"  # Deterministic offline verification of RAG grounding
os.environ["AUTO_SEED_BROCHURES"] = "true"
os.environ["SEED_DEMO_USER"] = "true"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-automated-verification"
os.environ["SMTP_EMAIL"] = ""
os.environ["SMTP_APP_PASSWORD"] = ""
os.environ["MONGODB_URI"] = ""
os.environ["SEED_USE_SAMPLE_ONLY"] = "true"

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient  # noqa: E402
from app.database import db_session  # noqa: E402
from app.email_service import EmailDeliveryError  # noqa: E402
from app.main import app  # noqa: E402
from app.seed_brochures import write_simple_pdf  # noqa: E402


def _extract_otp(plain_body: str) -> str:
    m = re.search(r"\b(\d{6})\b", plain_body)
    assert m, f"No 6-digit OTP found in email body: {plain_body}"
    return m.group(1)


def _extract_reset_token(plain_body: str) -> str:
    m = re.search(r"token=([A-Za-z0-9_\-]+)", plain_body)
    assert m, f"No reset token found in email body: {plain_body}"
    return m.group(1)


def run_tests() -> None:
    sent_emails: list[dict[str, str]] = []

    def fake_send_email(to_email: str, subject: str, plain_body: str, html_body: str) -> None:
        sent_emails.append({"to": to_email, "subject": subject, "plain": plain_body, "html": html_body})

    with TestClient(app) as client:
        # 1. Health endpoints are public and do not leak secrets
        for hp in ("/health", "/api/health"):
            r = client.get(hp)
            assert r.status_code == 200, f"{hp}: {r.text}"
            body = r.json()
            assert body["status"] == "ok"
            assert "secret" not in str(body).lower() and "password" not in str(body).lower()
        assert client.get("/health").json()["smtp_configured"] is False
        print("[PASS] 1. Health endpoints (/health, /api/health) OK & leak-free")

        # 2. OpenAPI schema builds cleanly with v1 routes
        openapi = client.get("/openapi.json")
        assert openapi.status_code == 200
        paths = openapi.json()["paths"]
        for expected in (
            "/api/v1/auth/register",
            "/api/v1/auth/verify-email",
            "/api/v1/auth/resend-otp",
            "/api/v1/auth/login",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",
            "/api/v1/dashboard/overview",
            "/api/v1/vehicles",
            "/api/v1/vehicles/recommend",
            "/api/v1/settings/profile",
            "/api/v1/documents/upload",
        ):
            assert expected in paths, f"Missing OpenAPI route: {expected}"
        print("[PASS] 2. OpenAPI schema valid with all /api/v1/* routes")

        # 3. Protected routes block unauthenticated users
        for path in (
            "/api/documents",
            "/api/conversations",
            "/api/system/status",
            "/api/v1/dashboard/overview",
            "/api/v1/vehicles",
            "/api/v1/settings/profile",
        ):
            res = client.get(path)
            assert res.status_code == 401, f"Expected 401 for {path}, got {res.status_code}"
        assert client.post("/api/chat", json={"message": "Hello"}).status_code == 401
        print("[PASS] 3. Protected endpoints reject unauthenticated access (401)")

        # 4. Demo login works (pre-verified) & bad password rejected
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "consultant@hyundai-demo.local", "password": "Hyundai@2026"},
        )
        assert login.status_code == 200, login.text
        demo_token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {demo_token}"}
        assert client.post(
            "/api/v1/auth/login",
            json={"email": "consultant@hyundai-demo.local", "password": "wrong-password"},
        ).status_code == 401
        print("[PASS] 4. Demo consultant login returns JWT; bad password rejected (401)")

        # 5. Registration validation + honest SMTP-unconfigured failure reporting
        assert client.post(
            "/api/v1/auth/register",
            json={"full_name": "Bad Email", "email": "not-an-email", "password": "StrongPassword123!"},
        ).status_code == 400
        assert client.post(
            "/api/v1/auth/register",
            json={"full_name": "Weak Pw", "email": "weak@example.com", "password": "short"},
        ).status_code in (400, 422)
        assert client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Mismatch Pw",
                "email": "mismatch@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "DifferentPassword123!",
            },
        ).status_code == 400

        with patch("app.email_service._send_email", side_effect=EmailDeliveryError("SMTP missing")):
            honest = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "No SMTP User",
                    "email": "nosmtp@example.com",
                    "password": "StrongPassword123!",
                    "confirm_password": "StrongPassword123!",
                },
            )
            assert honest.status_code == 201
            assert honest.json()["email_sent"] is False
            assert honest.json()["requires_verification"] is True
        print("[PASS] 5. Validation & honest email_sent=false reporting when SMTP fails")

        # 6. Full Gmail OTP flow (with mocked _send_email capturing real generated OTP)
        sent_emails.clear()
        with patch("app.email_service._send_email", side_effect=fake_send_email):
            reg = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "OTP Reviewer",
                    "email": "reviewer@example.com",
                    "password": "StrongPassword123!",
                    "confirm_password": "StrongPassword123!",
                },
            )
            assert reg.status_code == 201, reg.text
            assert reg.json()["email_sent"] is True
            assert len(sent_emails) == 1
            assert sent_emails[0]["subject"] == "Verify Your Email - Hyundai Intelligence"
            otp_1 = _extract_otp(sent_emails[0]["plain"])

            # Duplicate email rejected
            dup = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "OTP Reviewer",
                    "email": "reviewer@example.com",
                    "password": "StrongPassword123!",
                },
            )
            assert dup.status_code == 409

            # Unverified user CANNOT log in
            unv = client.post(
                "/api/v1/auth/login",
                json={"email": "reviewer@example.com", "password": "StrongPassword123!"},
            )
            assert unv.status_code == 403 and "EMAIL_NOT_VERIFIED" in unv.json()["detail"]

            # Resend cooldown enforced (429)
            cd = client.post("/api/v1/auth/resend-otp", json={"email": "reviewer@example.com"})
            assert cd.status_code == 429

            # Wrong OTP decrements attempts
            wrong_code = "000000" if otp_1 != "000000" else "999999"
            w_res = client.post(
                "/api/v1/auth/verify-email",
                json={"email": "reviewer@example.com", "otp": wrong_code},
            )
            assert w_res.status_code == 400 and "4 attempt(s)" in w_res.json()["detail"]

            # Simulate cooldown passed -> resend invalidates old OTP
            with db_session() as conn:
                past = (datetime.now(timezone.utc) - timedelta(seconds=10)).isoformat()
                conn.execute("UPDATE email_verifications SET resend_available_at = ?", (past,))
            rs = client.post("/api/v1/auth/resend-otp", json={"email": "reviewer@example.com"})
            assert rs.status_code == 200, rs.text
            otp_2 = _extract_otp(sent_emails[-1]["plain"])
            assert len(otp_2) == 6

            # Old OTP fails after resend
            if otp_1 != otp_2:
                old_try = client.post(
                    "/api/v1/auth/verify-email",
                    json={"email": "reviewer@example.com", "otp": otp_1},
                )
                assert old_try.status_code == 400

            # Simulate expired OTP -> rejected
            with db_session() as conn:
                expired = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
                conn.execute(
                    "UPDATE email_verifications SET expires_at = ? WHERE is_used = 0",
                    (expired,),
                )
            exp_try = client.post(
                "/api/v1/auth/verify-email",
                json={"email": "reviewer@example.com", "otp": otp_2},
            )
            assert exp_try.status_code == 400 and "expired" in exp_try.json()["detail"].lower()

            # Resend fresh OTP after clearing cooldown
            with db_session() as conn:
                past = (datetime.now(timezone.utc) - timedelta(seconds=10)).isoformat()
                conn.execute("UPDATE email_verifications SET resend_available_at = ?", (past,))
            assert client.post("/api/v1/auth/resend-otp", json={"email": "reviewer@example.com"}).status_code == 200
            otp_3 = _extract_otp(sent_emails[-1]["plain"])

            # Verify successfully!
            ok_v = client.post(
                "/api/v1/auth/verify-email",
                json={"email": "reviewer@example.com", "otp": otp_3},
            )
            assert ok_v.status_code == 200, ok_v.text
            user_b_token = ok_v.json()["access_token"]
            user_b_headers = {"Authorization": f"Bearer {user_b_token}"}
            assert ok_v.json()["user"]["is_verified"] is True

            # Reusing OTP fails
            reuse = client.post(
                "/api/v1/auth/verify-email",
                json={"email": "reviewer@example.com", "otp": otp_3},
            )
            assert reuse.status_code == 400
        print("[PASS] 6. Complete OTP lifecycle (cooldown, attempts, invalidation, expiry, verify, single-use)")

        # 7. Refresh token rotation & logout-all
        ref_res = client.post("/api/v1/auth/refresh")
        assert ref_res.status_code == 200, ref_res.text
        assert client.post("/api/v1/auth/logout-all", headers=user_b_headers).status_code == 200
        assert client.post("/api/v1/auth/refresh").status_code == 401
        print("[PASS] 7. Refresh token rotation & logout-all session revocation verified")

        # 8. Forgot password (non-enumerating) & reset password
        sent_emails.clear()
        with patch("app.email_service._send_email", side_effect=fake_send_email):
            unknown = client.post("/api/v1/auth/forgot-password", json={"email": "ghost@example.com"})
            assert unknown.status_code == 200 and len(sent_emails) == 0
            known = client.post("/api/v1/auth/forgot-password", json={"email": "reviewer@example.com"})
            assert known.status_code == 200 and len(sent_emails) == 1
            reset_tok = _extract_reset_token(sent_emails[0]["plain"])

            rp = client.post(
                "/api/v1/auth/reset-password",
                json={"token": reset_tok, "new_password": "NewStrongPassword456!"},
            )
            assert rp.status_code == 200, rp.text
            # Reusing reset token fails
            assert client.post(
                "/api/v1/auth/reset-password",
                json={"token": reset_tok, "new_password": "AnotherPassword789!"},
            ).status_code == 400
            # New password works
            relog = client.post(
                "/api/v1/auth/login",
                json={"email": "reviewer@example.com", "password": "NewStrongPassword456!"},
            )
            assert relog.status_code == 200
            user_b_headers = {"Authorization": f"Bearer {relog.json()['access_token']}"}
        print("[PASS] 8. Non-enumerating forgot-password & single-use reset-password verified")

        # 9. Seeded verified Hyundai reference brochures exist and are indexed
        docs_res = client.get("/api/v1/documents", headers=headers)
        assert docs_res.status_code == 200, docs_res.text
        docs = docs_res.json()
        models = {d["vehicle_model"] for d in docs}
        assert {"Alcazar", "Creta", "i20", "Aura"}.issubset(models), f"Missing models: {models}"
        assert all(d["processing_status"] == "indexed" and d["chunk_count"] > 0 for d in docs)
        print(f"[PASS] 9. Seeded {len(docs)} indexed public brochures: {sorted(models)}")

        # 10. Upload private PDF + duplicate rejection + strict user isolation
        custom_pdf_path = Path(_TMP.name) / "Hyundai_Venue_Private_Test.pdf"
        write_simple_pdf(
            custom_pdf_path,
            "Hyundai VENUE - Private Test Brochure",
            [
                [
                    ("title", "Hyundai Venue (Sub-compact SUV)"),
                    ("heading", "Private Engine Specification"),
                    ("body", "1.0L Turbo GDi Petrol Engine | Max Power: 120 PS | SecretCode: VENUE-PRIVATE-99."),
                ]
            ],
        )
        with custom_pdf_path.open("rb") as fh:
            up = client.post(
                "/api/v1/documents/upload?sync=true",
                headers=headers,
                files={"file": ("Hyundai_Venue_Private_Test.pdf", fh, "application/pdf")},
                data={"vehicle_model": "Venue", "model_year": "2026"},
            )
        assert up.status_code == 201, up.text
        venue_id = up.json()["id"]

        # Duplicate SHA-256 upload rejected (409)
        with custom_pdf_path.open("rb") as fh:
            dup_up = client.post(
                "/api/v1/documents/upload?sync=true",
                headers=headers,
                files={"file": ("Hyundai_Venue_Private_Test.pdf", fh, "application/pdf")},
            )
        assert dup_up.status_code == 409, f"Expected 409 duplicate, got {dup_up.status_code}"

        # User B CANNOT access User A's private document or preview it
        assert client.get(f"/api/v1/documents/{venue_id}", headers=user_b_headers).status_code == 403
        assert client.get(f"/api/v1/documents/{venue_id}/preview", headers=user_b_headers).status_code == 403
        assert client.delete(f"/api/v1/documents/{venue_id}", headers=user_b_headers).status_code == 403
        b_docs = client.get("/api/v1/documents", headers=user_b_headers).json()
        assert all(d["id"] != venue_id for d in b_docs)

        # User B's RAG chat cannot retrieve User A's private content
        b_chat = client.post(
            "/api/chat",
            headers=user_b_headers,
            json={"message": "What is the engine specification of Hyundai Venue?"},
        )
        assert b_chat.status_code == 200
        assert "VENUE-PRIVATE-99" not in b_chat.json()["assistant_message"]["content"]

        # Invalid PDF signature rejected
        assert client.post(
            "/api/v1/documents/upload?sync=true",
            headers=headers,
            files={"file": ("fake.pdf", b"NOT A REAL PDF FILE", "application/pdf")},
        ).status_code == 400
        print("[PASS] 10. Private PDF upload, duplicate 409, invalid signature 400 & strict user isolation verified")

        # 11. RAG Queries (Alcazar features, Alcazar vs Creta, variants, i20 vs Aura, unsupported Ioniq 9)
        q_alcazar = client.post(
            "/api/chat",
            headers=headers,
            json={"message": "List the features and engine specs of the Hyundai Alcazar."},
        )
        assert q_alcazar.status_code == 200, q_alcazar.text
        a1 = q_alcazar.json()["assistant_message"]
        assert "160 PS" in a1["content"] or "1,482 cc" in a1["content"]
        assert len(a1["citations"]) >= 1
        assert a1["metadata"]["support_status"] == "supported"
        conv_id = q_alcazar.json()["conversation_id"]

        q_cmp = client.post(
            "/api/compare",
            headers=headers,
            json={
                "vehicle_a": "Alcazar",
                "vehicle_b": "Creta",
                "categories": ["Engine & Performance", "Dimensions & Seating", "Safety"],
            },
        )
        assert q_cmp.status_code == 200
        cited_models = {c["vehicle_model"] for c in q_cmp.json()["citations"]}
        assert "Alcazar" in cited_models and "Creta" in cited_models
        assert "|" in q_cmp.json()["answer"]

        q_var = client.post(
            "/api/chat",
            headers=headers,
            json={
                "conversation_id": conv_id,
                "message": "Compare Hyundai Alcazar Executive, Prestige, Platinum, and Signature variants.",
            },
        )
        assert q_var.status_code == 200
        assert "Executive" in q_var.json()["assistant_message"]["content"]

        q_rec = client.post(
            "/api/chat",
            headers=headers,
            json={"message": "Should I choose the Hyundai i20 or Aura for city driving with CNG and good boot space?"},
        )
        assert q_rec.status_code == 200
        rec_models = {c["vehicle_model"] for c in q_rec.json()["assistant_message"]["citations"]}
        assert "i20" in rec_models and "Aura" in rec_models

        q_oos = client.post(
            "/api/chat",
            headers=headers,
            json={"message": "What is the towing capacity and battery size of the Hyundai Ioniq 9?"},
        )
        assert q_oos.status_code == 200
        oos_msg = q_oos.json()["assistant_message"]
        assert oos_msg["metadata"]["support_status"] == "unsupported"
        assert "couldn't verify" in oos_msg["content"].lower() or "do not" in oos_msg["content"].lower()
        print("[PASS] 11. All 5 RAG flows (features, compare, variants, recommend, unsupported refusal) verified")

        # 12. Dashboard Overview, Dynamic Vehicle Explorer, Recommend API & Settings
        ov = client.get("/api/v1/dashboard/overview", headers=headers)
        assert ov.status_code == 200 and ov.json()["kpis"]["processed_documents"] >= 4
        vehs = client.get("/api/v1/vehicles", headers=headers)
        assert vehs.status_code == 200 and any(v["name"] == "Alcazar" for v in vehs.json())
        rec_api = client.post(
            "/api/v1/vehicles/recommend",
            headers=headers,
            json={
                "requirements": "Comfortable Hyundai for family city driving with CNG and good safety.",
                "passengers": 5,
                "usage": "city",
                "fuel_preference": "CNG",
            },
        )
        assert rec_api.status_code == 200 and "answer" in rec_api.json()

        prof = client.get("/api/v1/settings/profile", headers=user_b_headers)
        assert prof.status_code == 200
        assert client.put("/api/v1/settings/profile", headers=user_b_headers, json={"full_name": "Updated Reviewer"}).status_code == 200
        assert client.put(
            "/api/v1/settings/preferences",
            headers=user_b_headers,
            json={"theme": "light", "include_citations": True, "default_compare_categories": ["Safety"]},
        ).status_code == 200
        print("[PASS] 12. Dashboard overview, Vehicle Explorer, Recommend API & Settings verified")

        # Cleanup uploaded private Venue doc & check index cleanup
        assert client.delete(f"/api/v1/documents/{venue_id}", headers=headers).status_code == 200
        assert "Venue" not in client.get("/api/system/status", headers=headers).json()["models_available"]

        # 13. Market Data CSV upload, anomaly audit, filtering & publish-to-RAG
        sample_csv = (
            "model,year,price,transmission,mileage,fuelType,tax(£),mpg,engineSize\n"
            " I20,2017,7999,Manual,17307,Petrol,145,58.9,1.2\n"
            " Tucson,2016,14499,Automatic,25233,Diesel,235,43.5,2.0\n"
            " I10,2017,92000,Automatic,35460,Petrol,150,47.9,1.2\n"
            " I10,2016,6499,Manual,23789,Petrol,20,60.1,1.0\n"
            " I10,2016,6499,Manual,23789,Petrol,20,60.1,1.0\n"
            " Ioniq,2018,18970,Automatic,14886,Hybrid,135,256.8,1.6\n"
            " Tucson,2016,11500,Manual,52455,Diesel,30,61.7,0.0\n"
        ).encode("utf-8")
        csv_up = client.post(
            "/api/market/upload",
            headers=headers,
            files={"file": ("hyundai_test.csv", sample_csv, "text/csv")},
        )
        assert csv_up.status_code == 201, csv_up.text
        ms = csv_up.json()
        assert ms["dataset"]["row_count"] == 7
        assert ms["dataset"]["duplicate_count"] == 1
        assert ms["dataset"]["zero_engine_count"] == 1
        assert ms["dataset"]["price_outlier_count"] == 1
        assert ms["dataset"]["mpg_anomaly_count"] == 1
        pub = client.post("/api/market/publish-rag", headers=headers)
        assert pub.status_code == 201
        pub_id = pub.json()["document_id"]
        assert client.delete(f"/api/v1/documents/{pub_id}", headers=headers).status_code == 200
        assert client.delete("/api/market", headers=headers).status_code == 200
        print("[PASS] 13. Market CSV upload, cleaning, anomaly flags & publish-to-RAG verified")

        print("\nALL 13 COMPREHENSIVE TEST SUITES PASSED SUCCESSFULLY!")


if __name__ == "__main__":
    run_tests()
