# HYUNDAI INTELLIGENCE — 5-Minute Demonstration Script

Target duration: **4–6 minutes**.  
**Important:** Keep `.env`, `GEMINI_API_KEY`, `SMTP_APP_PASSWORD`, and personal tokens out of frame during recording.

---

## Pre-Recording Checklist

1. Ensure `.env` has `GEMINI_API_KEY`, `SMTP_EMAIL`, and `SMTP_APP_PASSWORD` configured (if demonstrating live Gmail OTP).
2. Confirm frontend is built: `Set-Location frontend; npm run build`.
3. Start server: `python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000`.
4. Open `http://127.0.0.1:8000` in a clean browser window.

---

## Walkthrough Script

| Time | Scene | Action / Talking Points |
|---|---|---|
| **0:00 – 0:30** | **Landing Page** (`/`) | Show the hero (*"Meet Your Smarter Way to Explore Hyundai."*), RAG preview card, feature highlights, and independent-project disclaimer. |
| **0:30 – 1:15** | **Registration & Gmail OTP** (`/register` → `/verify-email`) | Register with a real Gmail address, show password strength meter & confirm password validation, open Gmail inbox showing *"Verify Your Email - Hyundai Intelligence"*, enter the 6-digit OTP (mention 5-min expiry, single-use, 60s resend timer). |
| **1:15 – 1:45** | **Dashboard Overview** (`/app`) | Highlight real database KPI cards (brochures, processed docs, conversations, available models), recent activity audit log, and collapsible sidebar. |
| **1:45 – 2:30** | **Document Management** (`/app/documents`) | Upload a Hyundai PDF brochure, watch status/progress update to `indexed`, open the **Embedded PDF Preview Modal**, inspect extracted **RAG Chunks**, and note duplicate/25 MB protection & ownership isolation. |
| **2:30 – 3:15** | **Alcazar Features & Citations** (`/app/chat`) | Ask *"List the key engine, safety, comfort, and technology features of the Hyundai Alcazar."* Open the **Citation Drawer** showing exact document name & page reference. |
| **3:15 – 3:55** | **Alcazar vs Creta & Variants** (`/app/compare` & `/app/chat`) | Compare Alcazar vs Creta side-by-side table, then ask about Alcazar variants (*Executive, Prestige, Platinum, Signature*) as a follow-up with conversation memory. |
| **3:55 – 4:30** | **i20 vs Aura Recommendation & Grounding Refusal** | Ask for a city/family/CNG recommendation between i20 and Aura. Then ask about **Hyundai Ioniq 9 towing capacity** to prove the assistant refuses unsupported questions instead of inventing specs. |
| **4:30 – 5:00** | **Vehicle Explorer, Market Data & Mobile View** | Briefly show dynamic `/app/vehicles`, CSV analytics in `/app/market`, searchable `/app/history`, `/app/settings`, and resize the browser to demonstrate the responsive mobile drawer. |
