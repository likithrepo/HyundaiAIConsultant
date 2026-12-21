"""Protected API routes for Hyundai used-car CSV market analytics."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from ..auth import get_current_user
from ..market_service import (
    clear_market_data,
    get_market_summary,
    ingest_market_csv,
    publish_market_summary_to_rag,
    query_market_listings,
)
from .docs_router import _parse_multipart_upload

router = APIRouter(prefix="/api/market", tags=["Market Data"])


@router.get("/summary")
def market_summary(
    deduplicate: bool = Query(default=True),
    _user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    return get_market_summary(deduplicate=deduplicate)


@router.get("/listings")
def market_listings(
    model: str | None = Query(default=None),
    fuel_type: str | None = Query(default=None),
    transmission: str | None = Query(default=None),
    year_min: int | None = Query(default=None),
    year_max: int | None = Query(default=None),
    max_price: float | None = Query(default=None),
    anomalies_only: bool = Query(default=False),
    hide_duplicates: bool = Query(default=True),
    sort_by: str = Query(default="price"),
    sort_dir: str = Query(default="desc"),
    limit: int = Query(default=40, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    return query_market_listings(
        model=model,
        fuel_type=fuel_type,
        transmission=transmission,
        year_min=year_min,
        year_max=year_max,
        max_price=max_price,
        anomalies_only=anomalies_only,
        hide_duplicates=hide_duplicates,
        sort_by=sort_by,
        sort_dir=sort_dir,
        limit=limit,
        offset=offset,
    )


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_market_csv(
    request: Request,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    content_type = request.headers.get("content-type", "")
    if "multipart/form-data" not in content_type.lower():
        raise HTTPException(status_code=400, detail="Upload must use multipart/form-data with a CSV file.")

    body = await request.body()
    if len(body) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="CSV file exceeds the 25 MB limit.")

    file_name, file_bytes, _fields = _parse_multipart_upload(content_type, body)
    if not file_name.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv dataset files are supported.")

    try:
        return ingest_market_csv(file_name, file_bytes, uploaded_by=current_user["id"])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/publish-rag", status_code=status.HTTP_201_CREATED)
def publish_to_rag(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Generate a summary PDF from the uploaded CSV and index it into the RAG Brochure Library."""
    try:
        return publish_market_summary_to_rag(owner_id=current_user["id"])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("")
def delete_market_dataset(
    _user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, str]:
    clear_market_data()
    return {"status": "deleted"}
