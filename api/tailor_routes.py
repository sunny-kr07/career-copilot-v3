"""HTTP routes for the Resume Tailor module."""
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from api.common import check_rate_limit, fail
from core.structure import StructureValidationError, structure_resume
from core.tailor import TailorValidationError, tailor_resume
from core.tailor_schemas import Answer, ResumeDoc

router = APIRouter()


class StructureIn(BaseModel):
    resume: str


class TailorIn(BaseModel):
    doc: ResumeDoc
    jd: str
    answers: list[Answer] = []


@router.post("/api/resume/structure")
def structure(body: StructureIn, request: Request) -> dict:
    check_rate_limit(request, bucket="resume_structure", max_requests=12, window_s=60)
    try:
        result = structure_resume(body.resume)
    except StructureValidationError as e:
        raise HTTPException(status_code=422, detail={"message": str(e)}) from e
    except Exception as e:
        raise fail(e)
    return result.model_dump()


@router.post("/api/tailor")
def tailor(body: TailorIn, request: Request) -> dict:
    check_rate_limit(request, bucket="resume_tailor", max_requests=15, window_s=60)
    try:
        result = tailor_resume(body.doc, body.jd, answers=body.answers)
    except TailorValidationError as e:
        raise HTTPException(status_code=422, detail={"message": str(e)}) from e
    except Exception as e:
        raise fail(e)
    return result.model_dump()
