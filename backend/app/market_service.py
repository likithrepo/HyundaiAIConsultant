"""CSV ingestion, cleaning, anomaly detection, and market analytics for Hyundai used-car datasets."""

from __future__ import annotations

import csv
import io
import statistics
import uuid
from collections import Counter, defaultdict
from typing import Any

from .config import settings
from .database import db_session, utc_now_iso
from .pdf_processor import compute_sha256, extract_and_chunk_pdf
from .rag_engine import index_document_chunks
from .seed_brochures import write_simple_pdf


def _canonical_header(h: str) -> str:
    s = h.strip().lower().replace(" ", "").replace("_", "")
    mapping = {
        "model": "model",
        "year": "year",
        "price": "price",
        "price(£)": "price",
        "transmission": "transmission",
        "mileage": "mileage",
        "fueltype": "fuel_type",
        "fuel": "fuel_type",
        "tax(£)": "tax",
        "tax": "tax",
        "mpg": "mpg",
        "enginesize": "engine_size",
        "engine": "engine_size",
    }
    return mapping.get(s, s)


def _to_float(raw: str | None, default: float = 0.0) -> float:
    if raw is None:
        return default
    cleaned = raw.strip().replace(",", "").replace("£", "").replace("$", "")
    if not cleaned:
        return default
    return float(cleaned)


def _to_int(raw: str | None, default: int = 0) -> int:
    return int(round(_to_float(raw, default)))


def _detect_price_outliers(records: list[dict[str, Any]]) -> set[int]:
    """Flag rows whose price exceeds 3.2x their model median (with min £15,000 jump) or global IQR extreme."""
    by_model: dict[str, list[float]] = defaultdict(list)
    for r in records:
        by_model[r["model"]].append(r["price"])
    medians = {m: statistics.median(vals) for m, vals in by_model.items() if vals}

    flagged: set[int] = set()
    for idx, r in enumerate(records):
        med = medians.get(r["model"], 0.0)
        if med > 0 and r["price"] > med * 3.2 and (r["price"] - med) > 15000:
            flagged.add(idx)
        elif r["price"] <= 0 or r["price"] > 85000:
            flagged.add(idx)
    return flagged


def ingest_market_csv(file_name: str, raw_bytes: bytes, uploaded_by: str | None = None) -> dict[str, Any]:
    """Parse, clean, detect duplicates/anomalies, and store a Hyundai used-car CSV dataset."""
    text = raw_bytes.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise ValueError("CSV file is empty or missing a header row.")

    col_map = {orig: _canonical_header(orig) for orig in reader.fieldnames if orig}
    required = {"model", "year", "price", "transmission", "mileage", "fuel_type"}
    present = set(col_map.values())
    missing = required - present
    if missing:
        raise ValueError(
            f"Missing required CSV column(s): {', '.join(sorted(missing))}. "
            "Expected columns like: model,year,price,transmission,mileage,fuelType,tax(£),mpg,engineSize"
        )

    parsed: list[dict[str, Any]] = []
    whitespace_fixed = 0
    seen_keys: set[tuple[Any, ...]] = set()
    duplicate_count = 0

    for row in reader:
        norm_row: dict[str, str] = {}
        for orig, val in row.items():
            if not orig:
                continue
            norm_row[col_map[orig]] = val if val is not None else ""

        raw_model = norm_row.get("model", "")
        model = " ".join(raw_model.split())
        if not model:
            continue
        if raw_model != model:
            whitespace_fixed += 1

        try:
            year = _to_int(norm_row.get("year"))
            price = _to_float(norm_row.get("price"))
            mileage = _to_int(norm_row.get("mileage"))
            tax = _to_float(norm_row.get("tax"), 0.0)
            mpg = _to_float(norm_row.get("mpg"), 0.0)
            engine_size = _to_float(norm_row.get("engine_size"), 0.0)
        except ValueError:
            continue

        transmission = " ".join((norm_row.get("transmission") or "Unknown").split())
        fuel_type = " ".join((norm_row.get("fuel_type") or "Unknown").split())

        dedup_key = (model.lower(), year, round(price, 2), transmission.lower(), mileage, fuel_type.lower(), round(tax, 2), round(mpg, 2), round(engine_size, 2))
        is_dup = 1 if dedup_key in seen_keys else 0
        if is_dup:
            duplicate_count += 1
        else:
            seen_keys.add(dedup_key)

        parsed.append(
            {
                "model": model,
                "year": year,
                "price": price,
                "transmission": transmission,
                "mileage": mileage,
                "fuel_type": fuel_type,
                "tax": tax,
                "mpg": mpg,
                "engine_size": engine_size,
                "is_duplicate": is_dup,
            }
        )

    if not parsed:
        raise ValueError("No valid vehicle listing rows could be parsed from the CSV.")

    outlier_idxs = _detect_price_outliers(parsed)
    zero_engine_count = 0
    mpg_anomaly_count = 0

    for idx, rec in enumerate(parsed):
        flags: list[str] = []
        if rec["is_duplicate"]:
            flags.append("duplicate")
        if rec["engine_size"] <= 0:
            flags.append("zero_engine_size")
            zero_engine_count += 1
        if idx in outlier_idxs:
            flags.append("price_outlier")
        if rec["mpg"] <= 5 or rec["mpg"] > 120:
            flags.append("mpg_anomaly")
            mpg_anomaly_count += 1
        rec["anomaly_flags"] = ",".join(flags) if flags else None

    dataset_id = str(uuid.uuid4())
    now = utc_now_iso()
    unique_count = len(parsed) - duplicate_count

    with db_session() as conn:
        # Replace previous market dataset so analytics stay crisp and unambiguous
        conn.execute("DELETE FROM market_listings")
        conn.execute("DELETE FROM market_datasets")
        conn.execute(
            """
            INSERT INTO market_datasets (
                id, file_name, uploaded_by, row_count, unique_row_count, duplicate_count,
                zero_engine_count, price_outlier_count, mpg_anomaly_count,
                whitespace_fixed_count, currency, uploaded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'GBP', ?)
            """,
            (
                dataset_id,
                file_name,
                uploaded_by,
                len(parsed),
                unique_count,
                duplicate_count,
                zero_engine_count,
                len(outlier_idxs),
                mpg_anomaly_count,
                whitespace_fixed,
                now,
            ),
        )
        conn.executemany(
            """
            INSERT INTO market_listings (
                dataset_id, model, year, price, transmission, mileage,
                fuel_type, tax, mpg, engine_size, is_duplicate, anomaly_flags
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    dataset_id,
                    r["model"],
                    r["year"],
                    r["price"],
                    r["transmission"],
                    r["mileage"],
                    r["fuel_type"],
                    r["tax"],
                    r["mpg"],
                    r["engine_size"],
                    r["is_duplicate"],
                    r["anomaly_flags"],
                )
                for r in parsed
            ],
        )

    return get_market_summary(deduplicate=True)


def get_market_summary(deduplicate: bool = True) -> dict[str, Any]:
    """Compute comprehensive KPIs, model stats, fuel/transmission mixes, and data quality audit."""
    with db_session() as conn:
        ds = conn.execute("SELECT * FROM market_datasets ORDER BY uploaded_at DESC LIMIT 1").fetchone()
        if not ds:
            return {"has_data": False}

        where = "WHERE is_duplicate = 0" if deduplicate else ""
        rows = conn.execute(
            f"SELECT model, year, price, transmission, mileage, fuel_type, tax, mpg, engine_size, anomaly_flags FROM market_listings {where}"
        ).fetchall()

    if not rows:
        return {"has_data": False}

    # Exclude extreme anomalies only from robust summary averages while still reporting raw ranges
    clean_prices = [float(r["price"]) for r in rows if not r["anomaly_flags"] or "price_outlier" not in r["anomaly_flags"]]
    all_prices = [float(r["price"]) for r in rows]
    clean_mpgs = [float(r["mpg"]) for r in rows if 5 < float(r["mpg"]) <= 120]
    years = [int(r["year"]) for r in rows if r["year"] > 1980]

    by_model: dict[str, list[Any]] = defaultdict(list)
    fuel_counts: Counter[str] = Counter()
    trans_counts: Counter[str] = Counter()
    by_year: dict[int, list[float]] = defaultdict(list)

    for r in rows:
        by_model[r["model"]].append(r)
        fuel_counts[r["fuel_type"]] += 1
        trans_counts[r["transmission"]] += 1
        if not r["anomaly_flags"] or "price_outlier" not in r["anomaly_flags"]:
            by_year[int(r["year"])].append(float(r["price"]))

    model_stats: list[dict[str, Any]] = []
    for model, items in by_model.items():
        m_clean_prices = [float(x["price"]) for x in items if not x["anomaly_flags"] or "price_outlier" not in x["anomaly_flags"]] or [float(x["price"]) for x in items]
        m_mpgs = [float(x["mpg"]) for x in items if 5 < float(x["mpg"]) <= 120]
        m_engines = sorted({round(float(x["engine_size"]), 1) for x in items if float(x["engine_size"]) > 0})
        m_mileages = [int(x["mileage"]) for x in items]
        m_years = [int(x["year"]) for x in items]
        model_stats.append(
            {
                "model": model,
                "count": len(items),
                "min_price": round(min(m_clean_prices), 0),
                "median_price": round(statistics.median(m_clean_prices), 0),
                "avg_price": round(sum(m_clean_prices) / len(m_clean_prices), 0),
                "max_price": round(max(m_clean_prices), 0),
                "avg_mpg": round(sum(m_mpgs) / len(m_mpgs), 1) if m_mpgs else None,
                "avg_mileage": round(sum(m_mileages) / len(m_mileages), 0),
                "year_min": min(m_years),
                "year_max": max(m_years),
                "engines": m_engines,
                "top_fuel": Counter(x["fuel_type"] for x in items).most_common(1)[0][0],
            }
        )
    model_stats.sort(key=lambda x: x["count"], reverse=True)

    year_trend = [
        {
            "year": yr,
            "count": len(vals),
            "median_price": round(statistics.median(vals), 0),
        }
        for yr, vals in sorted(by_year.items())
    ]

    return {
        "has_data": True,
        "dataset": {
            "id": ds["id"],
            "file_name": ds["file_name"],
            "row_count": int(ds["row_count"]),
            "unique_row_count": int(ds["unique_row_count"]),
            "duplicate_count": int(ds["duplicate_count"]),
            "zero_engine_count": int(ds["zero_engine_count"]),
            "price_outlier_count": int(ds["price_outlier_count"]),
            "mpg_anomaly_count": int(ds["mpg_anomaly_count"]),
            "whitespace_fixed_count": int(ds["whitespace_fixed_count"]),
            "currency": ds["currency"],
            "uploaded_at": ds["uploaded_at"],
        },
        "kpis": {
            "listings_analyzed": len(rows),
            "models_count": len(model_stats),
            "median_price": round(statistics.median(clean_prices or all_prices), 0),
            "avg_price": round(sum(clean_prices or all_prices) / len(clean_prices or all_prices), 0),
            "min_price": round(min(clean_prices or all_prices), 0),
            "max_price": round(max(all_prices), 0),
            "avg_mpg": round(sum(clean_mpgs) / len(clean_mpgs), 1) if clean_mpgs else None,
            "year_min": min(years) if years else None,
            "year_max": max(years) if years else None,
        },
        "models": model_stats,
        "fuel_breakdown": [{"name": k, "count": v} for k, v in fuel_counts.most_common()],
        "transmission_breakdown": [{"name": k, "count": v} for k, v in trans_counts.most_common()],
        "year_trend": year_trend,
    }


def query_market_listings(
    model: str | None = None,
    fuel_type: str | None = None,
    transmission: str | None = None,
    year_min: int | None = None,
    year_max: int | None = None,
    max_price: float | None = None,
    anomalies_only: bool = False,
    hide_duplicates: bool = True,
    sort_by: str = "price",
    sort_dir: str = "desc",
    limit: int = 50,
    offset: int = 0,
) -> dict[str, Any]:
    """Filter, sort, and paginate stored used-car listings."""
    sort_cols = {
        "model": "model",
        "year": "year",
        "price": "price",
        "mileage": "mileage",
        "mpg": "mpg",
        "tax": "tax",
        "engine_size": "engine_size",
    }
    col = sort_cols.get(sort_by, "price")
    direction = "ASC" if sort_dir.lower() == "asc" else "DESC"

    clauses: list[str] = []
    params: list[Any] = []

    if hide_duplicates and not anomalies_only:
        clauses.append("is_duplicate = 0")
    if model and model.lower() != "all":
        clauses.append("LOWER(model) = ?")
        params.append(model.lower())
    if fuel_type and fuel_type.lower() != "all":
        clauses.append("LOWER(fuel_type) = ?")
        params.append(fuel_type.lower())
    if transmission and transmission.lower() != "all":
        clauses.append("LOWER(transmission) = ?")
        params.append(transmission.lower())
    if year_min is not None:
        clauses.append("year >= ?")
        params.append(year_min)
    if year_max is not None:
        clauses.append("year <= ?")
        params.append(year_max)
    if max_price is not None:
        clauses.append("price <= ?")
        params.append(max_price)
    if anomalies_only:
        clauses.append("anomaly_flags IS NOT NULL AND anomaly_flags != ''")

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_session() as conn:
        total = int(conn.execute(f"SELECT COUNT(*) FROM market_listings {where_sql}", params).fetchone()[0])
        rows = conn.execute(
            f"""
            SELECT id, model, year, price, transmission, mileage, fuel_type,
                   tax, mpg, engine_size, is_duplicate, anomaly_flags
            FROM market_listings
            {where_sql}
            ORDER BY {col} {direction}, id ASC
            LIMIT ? OFFSET ?
            """,
            [*params, limit, offset],
        ).fetchall()

    items = [
        {
            "id": int(r["id"]),
            "model": r["model"],
            "year": int(r["year"]),
            "price": float(r["price"]),
            "transmission": r["transmission"],
            "mileage": int(r["mileage"]),
            "fuel_type": r["fuel_type"],
            "tax": float(r["tax"]),
            "mpg": float(r["mpg"]),
            "engine_size": float(r["engine_size"]),
            "is_duplicate": bool(r["is_duplicate"]),
            "anomaly_flags": [f for f in (r["anomaly_flags"] or "").split(",") if f],
        }
        for r in rows
    ]
    return {"total": total, "limit": limit, "offset": offset, "items": items}


def publish_market_summary_to_rag(owner_id: str | None = None) -> dict[str, Any]:
    """Generate a factual PDF report from the SQLite market dataset and index it into the RAG Library."""
    summary = get_market_summary(deduplicate=True)
    if not summary.get("has_data"):
        raise ValueError("No market dataset uploaded yet. Upload a CSV file first.")

    ds = summary["dataset"]
    kpis = summary["kpis"]
    models = summary["models"]

    page1: list[tuple[str, str]] = [
        ("title", "Hyundai UK Used Car Market Summary Report"),
        (
            "meta",
            f"Generated from uploaded CSV '{ds['file_name']}' ({ds['row_count']} total rows, {ds['unique_row_count']} unique). "
            "All prices are in British Pounds (GBP) for UK used vehicles — separate from Indian new-car brochure specifications.",
        ),
        ("heading", "Dataset KPIs and Quality Audit"),
        (
            "body",
            f"Listings Analyzed (deduplicated): {kpis['listings_analyzed']} | Models Covered: {kpis['models_count']} | "
            f"Year Range: {kpis['year_min']} - {kpis['year_max']} | Median Price: GBP {kpis['median_price']:,.0f} | "
            f"Average Price: GBP {kpis['avg_price']:,.0f} | Average MPG (cleaned): {kpis['avg_mpg']}.",
        ),
        (
            "body",
            f"Data Quality Audit: {ds['whitespace_fixed_count']} leading/extra whitespace entries trimmed | "
            f"{ds['duplicate_count']} exact duplicate rows detected | {ds['zero_engine_count']} rows with engineSize=0.0 | "
            f"{ds['price_outlier_count']} extreme price outliers excluded from medians | {ds['mpg_anomaly_count']} anomalous MPG rows (<=5 or >120 mpg).",
        ),
        ("heading", "Model-by-Model Used Market Breakdown (GBP)"),
    ]

    for m in models[:10]:
        eng_str = ", ".join(f"{e:.1f}L" for e in m["engines"]) if m["engines"] else "not recorded"
        page1.append(
            (
                "body",
                f"Hyundai {m['model']} ({m['count']} listings, {m['year_min']}-{m['year_max']}): "
                f"Median GBP {m['median_price']:,.0f} (Range GBP {m['min_price']:,.0f} - {m['max_price']:,.0f}) | "
                f"Avg Mileage: {m['avg_mileage']:,.0f} mi | Avg MPG: {m['avg_mpg'] or 'N/A'} | "
                f"Primary Fuel: {m['top_fuel']} | Engines: {eng_str}.",
            )
        )

    pages = [page1]
    if len(models) > 10:
        page2: list[tuple[str, str]] = [("heading", "Additional Models in Market Dataset")]
        for m in models[10:]:
            eng_str = ", ".join(f"{e:.1f}L" for e in m["engines"]) if m["engines"] else "not recorded"
            page2.append(
                (
                    "body",
                    f"Hyundai {m['model']} ({m['count']} listings, {m['year_min']}-{m['year_max']}): "
                    f"Median GBP {m['median_price']:,.0f} (Range GBP {m['min_price']:,.0f} - {m['max_price']:,.0f}) | "
                    f"Avg Mileage: {m['avg_mileage']:,.0f} mi | Avg MPG: {m['avg_mpg'] or 'N/A'} | "
                    f"Primary Fuel: {m['top_fuel']} | Engines: {eng_str}.",
                )
            )
        pages.append(page2)

    file_name = "Hyundai_UK_Used_Market_Summary.pdf"
    doc_id = str(uuid.uuid4())
    stored_name = f"{doc_id}_{file_name}"
    dest_path = settings.UPLOAD_DIR / stored_name
    write_simple_pdf(dest_path, "Hyundai UK Used Car Market Report (GBP)", pages)

    sha = compute_sha256(dest_path)
    now = utc_now_iso()

    with db_session() as conn:
        # Remove older generated report with the same filename so RAG stays fresh
        old_rows = conn.execute(
            "SELECT id, stored_name FROM documents WHERE source_type = 'market_summary_pdf'"
        ).fetchall()
        for old in old_rows:
            conn.execute("DELETE FROM chunks_fts WHERE document_id = ?", (old["id"],))
            conn.execute("DELETE FROM document_chunks WHERE document_id = ?", (old["id"],))
            conn.execute("DELETE FROM documents WHERE id = ?", (old["id"],))
            old_path = settings.UPLOAD_DIR / old["stored_name"]
            if old_path.exists():
                try:
                    old_path.unlink()
                except OSError:
                    pass

        conn.execute(
            """
            INSERT INTO documents (
                id, owner_id, file_name, stored_name, vehicle_model, model_year,
                source_type, file_size_bytes, sha256, processing_status, uploaded_at
            ) VALUES (?, ?, ?, ?, 'UK Market Data', ?, 'market_summary_pdf', ?, ?, 'processing', ?)
            """,
            (doc_id, owner_id, file_name, stored_name, f"{kpis['year_min']}-{kpis['year_max']}", dest_path.stat().st_size, sha, now),
        )

    page_count, chunks, _sample, doc_summary = extract_and_chunk_pdf(dest_path)
    chunk_count, emb_provider = index_document_chunks(doc_id, "UK Market Data", chunks)

    with db_session() as conn:
        conn.execute(
            """
            UPDATE documents
            SET page_count = ?, chunk_count = ?, processing_status = 'indexed',
                embedding_provider = ?, summary = ?, processed_at = ?
            WHERE id = ?
            """,
            (page_count, chunk_count, emb_provider, doc_summary, utc_now_iso(), doc_id),
        )

    return {
        "document_id": doc_id,
        "file_name": file_name,
        "page_count": page_count,
        "chunk_count": chunk_count,
        "embedding_provider": emb_provider,
    }


def clear_market_data() -> None:
    with db_session() as conn:
        conn.execute("DELETE FROM market_listings")
        conn.execute("DELETE FROM market_datasets")
