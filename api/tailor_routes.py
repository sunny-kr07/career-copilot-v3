"""HTTP routes for the Resume Tailor module."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.common import fail
from core.structure import StructureValidationError, structure_resume

router = APIRouter()


class StructureIn(BaseModel):
    resume: str


@router.post("/api/resume/structure")
def structure(body: StructureIn) -> dict:
    try:
        result = structure_resume(body.resume)
    except StructureValidationError as e:
        raise HTTPException(status_code=422, detail={"message": str(e)}) from e
    except Exception as e:
        raise fail(e)
    return result.model_dump()
