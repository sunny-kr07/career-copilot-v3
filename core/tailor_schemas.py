"""Data models for the Resume Tailor module."""
from typing import Literal

from pydantic import BaseModel, Field

SectionKind = Literal[
    "summary",
    "skills",
    "experience",
    "projects",
    "education",
    "certifications",
    "achievements",
    "other",
]

SECTION_LABELS: dict[str, str] = {
    "summary": "Professional Summary",
    "skills": "Technical Skills",
    "experience": "Work Experience",
    "projects": "Projects",
    "education": "Education",
    "certifications": "Certifications",
    "achievements": "Achievements",
    "other": "Other",
}


FontKey = Literal["carlito", "liberation_sans", "liberation_serif"]
TemplateId = Literal["classic", "modern", "compact"]
DividerStyle = Literal["line", "accent", "none"]
DateAlign = Literal["right", "inline"]
PaperSize = Literal["a4", "letter"]


class DesignSettings(BaseModel):
    id: TemplateId = "classic"
    font: FontKey = "liberation_serif"
    sizePt: float = Field(default=10.5, ge=10.0, le=12.0)
    lineHeight: float = Field(default=1.35, ge=1.1, le=1.7)
    marginMm: float = Field(default=18.0, ge=10.0, le=28.0)
    sectionGapPt: float = Field(default=14.0, ge=6.0, le=26.0)
    accent: str = "#2b241d"
    divider: DividerStyle = "line"
    dateAlign: DateAlign = "right"
    paper: PaperSize = "a4"


class Line(BaseModel):
    id: str
    text: str


class Entry(BaseModel):
    id: str
    heading: str = ""
    meta: str = ""
    lines: list[Line] = Field(default_factory=list)


class Section(BaseModel):
    id: str
    kind: SectionKind
    title: str
    hidden: bool = False
    entries: list[Entry] = Field(default_factory=list)


class ResumeDoc(BaseModel):
    name: str = ""
    contact: list[str] = Field(default_factory=list)
    sections: list[Section] = Field(default_factory=list)


class StructureResult(BaseModel):
    doc: ResumeDoc
    unplaced: list[str] = Field(default_factory=list)


EditOp = Literal["rewrite", "add", "remove", "reorder"]
FlagCode = Literal["number", "term", "strength", "placeholder"]


class Answer(BaseModel):
    id: str
    skill: str
    has_it: bool
    detail: str = ""


class Edit(BaseModel):
    id: str
    op: EditOp
    target_id: str
    new_text: str = ""
    order: list[str] = Field(default_factory=list)
    reason: str = ""
    jd_requirement: str = ""
    answer_ids: list[str] = Field(default_factory=list)


class Flag(BaseModel):
    code: FlagCode
    value: str


class CheckedEdit(Edit):
    status: Literal["verified", "needs_review"]
    flags: list[Flag] = Field(default_factory=list)
