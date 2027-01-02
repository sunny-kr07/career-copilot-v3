"""HTTP routes for the Job Tracker module (Phase 3: Quick Add AI)."""
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from api.common import check_rate_limit, fail
from core.tracker_extract import ExtractValidationError, extract_job_fields

router = APIRouter()


class TrackerExtractIn(BaseModel):
    text: str


@router.post("/api/tracker/extract")
def tracker_extract(body: TrackerExtractIn, request: Request) -> dict:
    check_rate_limit(request, bucket="tracker_extract", max_requests=12, window_s=60)
    try:
        result = extract_job_fields(body.text)
    except ExtractValidationError as e:
        raise HTTPException(status_code=422, detail={"message": str(e)}) from e
    except Exception as e:
        raise fail(e)
    return result.model_dump()
