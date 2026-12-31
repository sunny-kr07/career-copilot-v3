"""HTTP routes for the Resume Tailor module."""
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel

from api.common import check_rate_limit, fail
from app.ui_helpers import safe_filename
from core.resume_export import build_resume_docx
from core.structure import StructureValidationError, structure_resume
from core.tailor import TailorValidationError, tailor_resume
from core.tailor_schemas import DesignSettings, ResumeDoc

router = APIRouter()


class StructureIn(BaseModel):
    resume: str


class TailorIn(BaseModel):
    doc: ResumeDoc
    jd: str


class ExportIn(BaseModel):
    doc: ResumeDoc
    design: DesignSettings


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
        result = tailor_resume(body.doc, body.jd)
    except TailorValidationError as e:
        raise HTTPException(status_code=422, detail={"message": str(e)}) from e
    except Exception as e:
        raise fail(e)
    return result.model_dump()


@router.post("/api/resume/export")
def export_resume(body: ExportIn) -> Response:
    try:
        docx_bytes = build_resume_docx(body.doc, body.design)
    except Exception as e:
        raise HTTPException(status_code=500, detail={"message": "The DOCX file could not be built. Please try again."}) from e
    name = safe_filename(body.doc.name, "resume")
    return Response(
        docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{name}-tailored.docx"'},
    )
