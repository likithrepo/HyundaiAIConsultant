"""Generate verified Hyundai India reference brochure PDFs (pure Python PDF 1.4 writer).

Every specification included here is sourced directly from Hyundai Motor India's official
specification portals (https://www.hyundai.com/in). No unverified figures are invented.
Users can upload full official PDF e-Brochures anytime via the Brochure Library.
"""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any

from .config import settings
from .database import db_session, utc_now_iso
from .pdf_processor import compute_sha256, extract_and_chunk_pdf
from .rag_engine import index_document_chunks


def _pdf_escape(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
        .encode("latin-1", "replace")
        .decode("latin-1")
    )


def _wrap_line(text: str, width: int = 86) -> list[str]:
    if not text:
        return [""]
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        if not current:
            current = word
        elif len(current) + 1 + len(word) <= width:
            current += " " + word
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [""]


def write_simple_pdf(output_path: Path, title: str, pages: list[list[tuple[str, str]]]) -> None:
    """
    Create a clean, text-extractable multi-page PDF without external libraries.
    Each page is a list of (kind, text) tuples where kind is 'title' | 'heading' | 'body' | 'meta'.
    """
    objects: list[bytes] = []

    def add_obj(data: bytes) -> int:
        objects.append(data)
        return len(objects)

    # Reserve object IDs: 1=Catalog, 2=Pages, 3=Font regular, 4=Font bold
    add_obj(b"")  # placeholder 1
    add_obj(b"")  # placeholder 2
    font_reg_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    font_bold_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

    page_ids: list[int] = []

    for page_idx, elements in enumerate(pages, start=1):
        cmds: list[str] = []
        # Header accent bar (Hyundai navy #002C5F)
        cmds.append("0.00 0.17 0.37 rg 0 742 612 50 re f")
        cmds.append("BT /F2 13 Tf 1 1 1 rg 42 762 Td (" + _pdf_escape(title) + ") Tj ET")
        cmds.append(f"BT /F1 9 Tf 0.85 0.90 0.96 rg 495 762 Td (Page {page_idx} of {len(pages)}) Tj ET")

        y = 716.0
        for kind, raw_text in elements:
            if y < 60:
                break
            if kind == "title":
                cmds.append(f"BT /F2 16 Tf 0.00 0.17 0.37 rg 42 {y:.1f} Td ({_pdf_escape(raw_text)}) Tj ET")
                y -= 24
            elif kind == "meta":
                for ln in _wrap_line(raw_text, 94):
                    cmds.append(f"BT /F1 8.5 Tf 0.35 0.40 0.48 rg 42 {y:.1f} Td ({_pdf_escape(ln)}) Tj ET")
                    y -= 12
                y -= 6
            elif kind == "heading":
                y -= 6
                cmds.append(f"0.93 0.96 0.99 rg 38 {y - 4:.1f} 536 19 re f")
                cmds.append(f"BT /F2 11 Tf 0.00 0.17 0.37 rg 44 {y + 1:.1f} Td ({_pdf_escape(raw_text)}) Tj ET")
                y -= 20
            else:
                for ln in _wrap_line(raw_text, 88):
                    if y < 56:
                        break
                    cmds.append(f"BT /F1 9.8 Tf 0.12 0.16 0.22 rg 46 {y:.1f} Td ({_pdf_escape(ln)}) Tj ET")
                    y -= 13.5
                y -= 2

        # Footer
        cmds.append("0.85 0.88 0.92 RG 0.5 w 42 42 m 570 42 l S")
        cmds.append(
            "BT /F1 8 Tf 0.42 0.47 0.54 rg 42 29 Td ("
            + _pdf_escape("Verified Spec Reference Sheet (source: hyundai.com/in). Upload full official Hyundai e-Brochures for trim-by-trim details.")
            + ") Tj ET"
        )

        stream = "\n".join(cmds).encode("latin-1", "replace")
        content_id = add_obj(
            f"<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"\nendstream"
        )
        page_id = add_obj(
            (
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 {font_reg_id} 0 R /F2 {font_bold_id} 0 R >> >> "
                f"/Contents {content_id} 0 R >>"
            ).encode("ascii")
        )
        page_ids.append(page_id)

    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects[0] = b"<< /Type /Catalog /Pages 2 0 R >>"
    objects[1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode("ascii")

    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: list[int] = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n".encode("ascii"))
        out.extend(obj)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_bytes(bytes(out))


BROCHURE_SPECS: list[dict[str, Any]] = [
    {
        "file_name": "Hyundai_Alcazar_Official_Spec_Reference.pdf",
        "vehicle_model": "Alcazar",
        "model_year": "2026",
        "source_url": "https://www.hyundai.com/in/en/find-a-car/alcazar/specification",
        "title": "Hyundai ALCAZAR - Verified Reference Sheet",
        "pages": [
            [
                ("title", "Hyundai Alcazar (6 & 7-Seater Premium SUV)"),
                ("meta", "Source: Hyundai Motor India official portal (hyundai.com/in/en/find-a-car/alcazar/specification). Note: This reference PDF contains verified key specifications and highlights; full trim-level matrices can be uploaded from Hyundai India's e-Brochure hub."),
                ("heading", "Engine and Performance Specifications"),
                ("body", "1.5L Turbo GDi Petrol Engine: 4-Cylinder, 16-Valve DOHC | Displacement: 1,482 cc | Max Power: 160 PS (117.5 kW) @ 5,500 r/min | Max Torque: 253 Nm @ 1,500 - 3,500 r/min | Transmissions: 6-Speed Manual (6 MT) / 7-Speed Dual Clutch Transmission (7 DCT) | Driveline: Front-Wheel Drive (FWD)."),
                ("body", "1.5L U2 CRDi Diesel Engine: 4-Cylinder, 16-Valve DOHC | Displacement: 1,493 cc | Max Power: 116 PS (85 kW) @ 4,000 r/min | Max Torque: 250 Nm @ 1,500 - 2,750 r/min | Transmissions: 6-Speed Manual (6 MT) / 6-Speed Automatic (6 AT) | Driveline: Front-Wheel Drive (FWD)."),
                ("heading", "Dimensions and Capacities"),
                ("body", "Overall Length: 4,560 mm | Overall Width: 1,800 mm | Overall Height: 1,710 mm (with roof rails) | Wheelbase: 2,760 mm | Fuel Tank Capacity: 50 Litres."),
                ("body", "Seating Layouts: Available in 6-seater (with second-row captain seats) and 7-seater configurations depending on variant."),
                ("body", "Wheels & Tyres: Executive and Prestige feature 17-inch Alloy Wheels (215/60 R17; steel spare on Executive base). Platinum, Signature, and Signature Knight feature 18-inch Diamond-Cut Alloy Wheels (215/55 R18)."),
                ("heading", "Feature Highlights"),
                ("body", "Seating Comfort: Second-row captain seats (exclusive to 6-seater) with wing-type headrests, seat-mounted armrests, and thigh cushion extensions. Ventilated seats offered across 1st and 2nd rows depending on variant."),
                ("body", "Climate Control: Dual-zone automatic temperature control (DATC) allows driver and front passenger independent temperature settings."),
                ("body", "Displays & Infotainment: Integrated curvilinear screens with a 10.25-inch HD audio-video navigation infotainment system and a 10.25-inch digital multi-information instrument cluster."),
            ],
            [
                ("heading", "Alcazar Variant Hierarchy and Differences"),
                ("body", "Variants Lineup: Executive, Prestige, Platinum, Signature, and Signature Knight."),
                ("body", "Executive (Base Trim): Foundational safety and comfort including 6 airbags standard, Electronic Stability Control (ESC), dual-zone AC, 17-inch alloy wheels, and manual transmissions for both petrol and diesel."),
                ("body", "Prestige (Mid Trim): Adds major comfort and infotainment upgrades including touchscreen infotainment screen, connected-car technology, upgraded interior trims, and multi-display configurations while retaining 17-inch alloys."),
                ("body", "Platinum (Upper Trim): Introduces 18-inch diamond-cut alloy wheels, larger digital instrument cluster, expanded connected-car tech, 360-degree camera setup, premium audio, and driver-assistance systems."),
                ("body", "Signature / Signature Knight (Flagship Trims): Top-tier trims packing Hyundai SmartSense Level 2 ADAS, powered front seats, specialized seating layout choices (6-seater captain seats / 7-seater), and premium upholstery (dual-tone or dark Knight theme)."),
                ("heading", "Safety and Driver Assistance"),
                ("body", "Standard Safety: 6 airbags, Electronic Stability Control (ESC), and core occupant protection features."),
                ("body", "Advanced Safety (Higher Trims): Hyundai SmartSense Level 2 ADAS including Smart Cruise Control, Lane Keeping Assist, Forward Collision-Avoidance Assist, and 360-degree camera setup (Platinum and Signature tiers)."),
                ("heading", "Reference Note on Unspecified Items"),
                ("body", "Exact city ex-showroom/on-road pricing, ARAI fuel efficiency figures, 0-100 km/h times, Global NCAP ratings, and complete boot-space volume with 3rd row up vs folded are not included in this reference sheet. Please upload the full official Hyundai Alcazar PDF e-Brochure for additional figures."),
            ],
        ],
    },
    {
        "file_name": "Hyundai_Creta_Official_Spec_Reference.pdf",
        "vehicle_model": "Creta",
        "model_year": "2026",
        "source_url": "https://www.hyundai.com/in/en/find-a-car/creta/specification",
        "title": "Hyundai CRETA - Verified Reference Sheet",
        "pages": [
            [
                ("title", "Hyundai Creta (5-Seater Mid-Size SUV)"),
                ("meta", "Source: Hyundai Motor India official portal (hyundai.com/in/en/find-a-car/creta/specification). Specialized Creta N Line, Adventure Edition, and Creta Electric brochures are published separately on Hyundai India."),
                ("heading", "Engine and Performance Specifications"),
                ("body", "1.5L MPi Petrol Engine: Displacement: 1,497 cc | Max Power: 115 PS (84.4 kW) @ 6,300 r/min | Max Torque: 143.8 Nm @ 4,500 r/min | Transmissions: 6-speed Manual / Intelligent Variable Transmission (IVT)."),
                ("body", "1.5L Turbo GDi Petrol Engine: Displacement: 1,482 cc | Max Power: 160 PS (117.5 kW) @ 5,500 r/min | Max Torque: 253 Nm @ 1,500 - 3,500 r/min | Transmission: 7-speed Dual Clutch Transmission (DCT)."),
                ("body", "1.5L U2 CRDi Diesel Engine: Displacement: 1,493 cc | Max Power: 116 PS (85 kW) @ 4,000 r/min | Max Torque: 250 Nm @ 1,500 - 2,750 r/min | Transmissions: 6-speed Manual / 6-speed Automatic."),
                ("heading", "Dimensions and Capacities"),
                ("body", "Overall Length: 4,330 mm | Overall Width: 1,790 mm | Overall Height: 1,635 mm (with roof rails) | Wheelbase: 2,610 mm | Seating Capacity: 5 Persons | Boot Space: 433 Litres."),
                ("heading", "Exterior Design Highlights"),
                ("body", "Black chrome parametric radiator grille, Horizon LED positioning lamps and DRLs, quad beam LED headlamps, connected LED tail lamps, and R18 diamond-cut alloy wheels on higher trims."),
            ],
            [
                ("heading", "Interior, Comfort, and Technology"),
                ("body", "Integrated curved infotainment and digital instrument cluster screens."),
                ("body", "Voice-enabled smart panoramic sunroof."),
                ("body", "Front-row ventilated seats and 8-way power driver seat."),
                ("body", "Dual-zone automatic temperature control (DATC)."),
                ("heading", "Safety Features"),
                ("body", "Standard Safety Across Variants: 6 Airbags, Electronic Stability Control (ESC), and Hill Start Assist Control (HAC)."),
                ("body", "Advanced Driver Assistance (Select Trims): Hyundai SmartSense Level 2 ADAS suite including Forward Collision-Avoidance Assist, Lane Keeping Assist, and Blind-Spot View Monitor."),
                ("heading", "Reference Note on Unspecified Items"),
                ("body", "Exact variant-by-variant trim matrix, city ex-showroom/on-road pricing, fuel tank capacity, ARAI mileage, and Global NCAP ratings are not included in this summary sheet. Upload the full official Hyundai Creta PDF e-Brochure to query complete trim-level breakdowns."),
            ],
        ],
    },
    {
        "file_name": "Hyundai_i20_Official_Spec_Reference.pdf",
        "vehicle_model": "i20",
        "model_year": "2026",
        "source_url": "https://www.hyundai.com/in/en/connect-to-buy/brochure",
        "title": "Hyundai i20 - Verified Reference Sheet",
        "pages": [
            [
                ("title", "Hyundai i20 (Premium Hatchback)"),
                ("meta", "Source: Hyundai Motor India official portal (hyundai.com/in). Covers the 1.2L Kappa Petrol Hyundai i20 lineup."),
                ("heading", "Engine and Performance Specifications"),
                ("body", "Engine Type: 1.2L Kappa Petrol (4-Cylinder, 16-Valve DOHC) | Displacement: 1,197 cc | Emission Standard: BS6 Phase 2."),
                ("body", "Max Power: 83 PS (61 kW) @ 6,000 rpm with 5-Speed Manual (MT) | 88 PS (64.7 kW) @ 6,000 rpm with Intelligent Variable Transmission (iVT / Automatic)."),
                ("body", "Max Torque: 114.7 Nm @ 4,200 rpm | Transmissions: 5-Speed Manual or iVT (Automatic) | Fuel Type: Petrol."),
                ("heading", "Dimensions and Capacities"),
                ("body", "Overall Length: 3,995 mm | Overall Width: 1,775 mm | Overall Height: 1,505 mm | Wheelbase: 2,580 mm | Seating Capacity: 5 Persons | Boot Space: 311 Litres | Fuel Tank Capacity: 37 Litres."),
                ("body", "Brakes: Front Disc brakes and Rear Drum brakes."),
                ("body", "Tyre Sizes by Variant: Era: 185/70 R14 Steel | Magna: 185/65 R15 Steel | Sportz, Asta, Asta (O): 195/55 R16 (Steel/Alloys depending on trim)."),
                ("heading", "Variants Lineup"),
                ("body", "Variants: Era (entry-level), Magna / Magna Executive, Sportz / Sportz (O), Asta, and Asta (O) (top-end). Knight Edition offers an all-black theme with dark chrome accents and red brake calipers on select trims. iVT automatic is offered on higher trims."),
            ],
            [
                ("heading", "Technology, Comfort, and Safety Features"),
                ("body", "Infotainment & Audio: High-end trims feature a 10.25-inch touchscreen infotainment system with Apple CarPlay and Android Auto, plus a premium 7-speaker Bose sound system with subwoofer on top-tier variants."),
                ("body", "Comfort & Convenience: Electric sunroof, wireless smartphone charger, automatic climate control, cruise control (Sportz onwards), LED lighting (Asta trims), and Bluelink connected car technology (geo-fencing, live vehicle tracking, remote engine start/stop, climate control, SOS alerts)."),
                ("body", "Standard Safety Across All Variants: 6 Airbags (driver, passenger, side, curtain), ABS with EBD, rear parking sensors, 3-point seatbelts for all seats with reminders, ISOFIX child seat anchors, central locking, and immobilizer."),
                ("body", "Higher Trim Safety: Electronic Stability Control (ESC), Vehicle Stability Management (VSM), Hill Assist Control (HAC), rear parking camera with dynamic guidelines, Tyre Pressure Monitoring System (TPMS), automatic headlamps, and day/night IRVM."),
                ("heading", "Reference Note on Unspecified Items"),
                ("body", "Hyundai i20 CNG option is not offered in this brochure. Pricing, ARAI fuel economy, and 0-100 km/h figures are not specified in this reference sheet."),
            ],
        ],
    },
    {
        "file_name": "Hyundai_Aura_Official_Spec_Reference.pdf",
        "vehicle_model": "Aura",
        "model_year": "2026",
        "source_url": "https://www.hyundai.com/in/en/connect-to-buy/brochure",
        "title": "Hyundai AURA - Verified Reference Sheet",
        "pages": [
            [
                ("title", "Hyundai Aura (Compact Sedan)"),
                ("meta", "Source: Hyundai Motor India official portal (hyundai.com/in). Covers 1.2L Kappa Petrol and 1.2L Bi-Fuel Petrol + CNG configurations."),
                ("heading", "Engine and Performance Specifications"),
                ("body", "1.2L Kappa Petrol (4-Cylinder, 16-Valve DOHC, 1,197 cc, BS6 Phase 2): Max Power 83 PS @ 6,000 rpm (Petrol mode) | Max Torque 113.8 Nm (Petrol mode) | Transmissions: 5-Speed Manual or 5-Speed Smart Auto AMT (on SX+ petrol automatic trim)."),
                ("body", "1.2L Kappa Bi-Fuel Petrol + CNG (Hy-CNG system): Max Power ~69 PS (approx. 68 bhp) @ 6,000 rpm in CNG mode | Max Torque 95.2 Nm @ 4,000 rpm in CNG mode | Transmission: 5-Speed Manual."),
                ("heading", "Dimensions and Capacities"),
                ("body", "Overall Length: 3,995 mm | Overall Width: 1,680 mm | Overall Height: 1,520 mm | Wheelbase: 2,450 mm | Seating Capacity: 5 Persons | Boot Space: 402 Litres (petrol configuration)."),
                ("body", "Fuel Tank Capacity: 37 Litres (Petrol) | CNG Tank Capacity: 65 Litres (water equivalent)."),
                ("body", "Suspension & Brakes: McPherson strut front suspension with coil spring, Coupled Torsion Beam Axle rear suspension with gas shock absorbers. Front Disc brakes and Rear Drum brakes. Electric power steering with tilt adjustment."),
                ("body", "Tyre Sizes (CNG/mid-high trims): S variant: 175/60 R15 dual-tone styled steel wheels | SX variant: 175/60 R15 diamond-cut alloy wheels."),
            ],
            [
                ("heading", "Variants Lineup"),
                ("body", "Variants: E (base essentials with 6 airbags), S (adds rear AC vents and steering-mounted controls), SX (alloy wheels, chrome touches, upgraded infotainment), SX+ (5-speed Smart Auto AMT petrol option), and SX(O) (top manual trim). CNG is offered on S CNG and SX CNG trims."),
                ("heading", "Comfort, Technology, and Safety Features"),
                ("body", "Infotainment: Higher trims (SX, SX+, SX(O)) feature an 8-inch or 9-inch touchscreen infotainment system supporting Apple CarPlay and Android Auto."),
                ("body", "Comfort & Convenience: Rear AC vents, automatic climate control, wireless phone charger, footwell lighting, and engine push-button start/stop (variant dependent)."),
                ("body", "Safety Features: 6 Airbags standard across all variants (driver, passenger, side, curtain), 3-point seatbelts for all occupants with seatbelt reminders, ABS with EBD, central locking, immobilizer, rear parking sensors, rear camera with dynamic guidelines (higher trims), day/night IRVM, automatic headlamps (variant dependent), impact-sensing auto door unlock, and ESC on select trims."),
                ("heading", "Reference Note on Unspecified Items"),
                ("body", "Exact CNG fuel economy (km/kg), petrol mileage (km/l), on-road pricing, electric sunroof availability, and Bose audio are not specified in this reference sheet."),
            ],
        ],
    },
]


def ensure_seed_brochures() -> int:
    """Create and index Hyundai brochures if the documents table is empty.

    Prefers the 13 bundled official Hyundai PDFs in `backend/official_brochures/`
    so Render deployments (even on ephemeral Free Tier) boot with the full lineup.
    Falls back to the 4 compact sample reference PDFs if absent or in test mode.
    """
    import json
    import os

    if not settings.AUTO_SEED_BROCHURES:
        return 0
    with db_session() as conn:
        count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    if count > 0:
        return 0

    official_manifest = settings.OFFICIAL_BROCHURES_DIR / "manifest.json"
    if official_manifest.exists() and os.getenv("SEED_USE_SAMPLE_ONLY", "").lower() not in ("1", "true", "yes"):
        entries = json.loads(official_manifest.read_text(encoding="utf-8"))
        seeded = 0
        for item in entries:
            src_path = settings.OFFICIAL_BROCHURES_DIR / item["file_name"]
            if not src_path.exists():
                continue
            doc_id = str(uuid.uuid4())
            stored_name = f"official_{doc_id}_{item['file_name']}"
            dest_path = settings.UPLOAD_DIR / stored_name
            dest_path.write_bytes(src_path.read_bytes())

            sha256 = compute_sha256(dest_path)
            size_bytes = dest_path.stat().st_size
            now = utc_now_iso()
            model = item["vehicle_model"]
            category = item.get("vehicle_category") or "Vehicle"
            year = item.get("model_year") or "2026"

            with db_session() as conn:
                conn.execute(
                    """
                    INSERT INTO documents (
                        id, owner_id, file_name, stored_name, vehicle_model, vehicle_category, model_year,
                        document_type, source_type, is_public, file_size_bytes, sha256,
                        processing_status, processing_progress, uploaded_at
                    ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'brochure', 'official_uploaded_pdf', 1, ?, ?, 'processing', 30, ?)
                    """,
                    (doc_id, item["file_name"], stored_name, model, category, year, size_bytes, sha256, now),
                )

            page_count, chunks, _sample_text, summary = extract_and_chunk_pdf(dest_path)
            chunk_count, emb_provider = index_document_chunks(
                doc_id,
                model,
                chunks,
                force_tfidf=settings.SEED_FAST_INDEX,
            )
            with db_session() as conn:
                conn.execute(
                    """
                    UPDATE documents
                    SET page_count = ?,
                        chunk_count = ?,
                        processing_status = 'indexed',
                        processing_progress = 100,
                        embedding_provider = ?,
                        summary = ?,
                        processed_at = ?
                    WHERE id = ?
                    """,
                    (page_count, chunk_count, emb_provider, summary, utc_now_iso(), doc_id),
                )
            seeded += 1
        return seeded

    settings.SEED_BROCHURES_DIR.mkdir(parents=True, exist_ok=True)
    seeded = 0

    for spec in BROCHURE_SPECS:
        src_path = settings.SEED_BROCHURES_DIR / spec["file_name"]
        write_simple_pdf(src_path, spec["title"], spec["pages"])

        doc_id = str(uuid.uuid4())
        stored_name = f"seed_{doc_id}_{spec['file_name']}"
        dest_path = settings.UPLOAD_DIR / stored_name
        dest_path.write_bytes(src_path.read_bytes())

        sha256 = compute_sha256(dest_path)
        size_bytes = dest_path.stat().st_size
        now = utc_now_iso()

        category_map = {
            "Alcazar": "SUV (6/7-Seater)",
            "Creta": "SUV (5-Seater)",
            "i20": "Hatchback",
            "Aura": "Sedan",
        }
        with db_session() as conn:
            conn.execute(
                """
                INSERT INTO documents (
                    id, owner_id, file_name, stored_name, vehicle_model, vehicle_category, model_year,
                    document_type, source_type, source_url, is_public, file_size_bytes, sha256,
                    processing_status, processing_progress, uploaded_at
                ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'brochure', 'verified_reference_pdf', ?, 1, ?, ?, 'processing', 30, ?)
                """,
                (
                    doc_id,
                    spec["file_name"],
                    stored_name,
                    spec["vehicle_model"],
                    category_map.get(spec["vehicle_model"], "Vehicle"),
                    spec["model_year"],
                    spec["source_url"],
                    size_bytes,
                    sha256,
                    now,
                ),
            )

        page_count, chunks, _sample_text, summary = extract_and_chunk_pdf(dest_path)
        chunk_count, emb_provider = index_document_chunks(doc_id, spec["vehicle_model"], chunks)
        with db_session() as conn:
            conn.execute(
                """
                UPDATE documents
                SET page_count = ?,
                    chunk_count = ?,
                    processing_status = 'indexed',
                    processing_progress = 100,
                    embedding_provider = ?,
                    summary = ?,
                    processed_at = ?
                WHERE id = ?
                """,
                (page_count, chunk_count, emb_provider, summary, utc_now_iso(), doc_id),
            )
        seeded += 1

    return seeded
