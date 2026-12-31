"""Unit tests for core.tailor (Phase 4: rewrite-only suggestions & validation)."""
from unittest.mock import patch

import pytest

from core.tailor import (
    MAX_JD_CHARS,
    TailorValidationError,
    _RawEdit,
    _TailorResponse,
    tailor_resume,
    validate_and_verify_edits,
)
from core.tailor_schemas import Entry, Line, ResumeDoc, Section


def _sample_doc() -> ResumeDoc:
    return ResumeDoc(
        name="Aarav Nair",
        contact=["aarav@example.com"],
        sections=[
            Section(
                id="s1",
                kind="summary",
                title="Summary",
                entries=[Entry(id="e1", lines=[Line(id="l1", text="Backend developer building REST APIs with Python and FastAPI.")])],
            ),
            Section(
                id="s2",
                kind="experience",
                title="Work Experience",
                entries=[
                    Entry(
                        id="e2",
                        heading="Software Intern",
                        meta="Acme · 2025",
                        lines=[
                            Line(id="l2", text="Helped build API endpoints in Python for internal reporting."),
                            Line(id="l3", text="Wrote SQL queries to inspect billing records."),
                        ],
                    )
                ],
            ),
            Section(
                id="s3",
                kind="skills",
                title="Skills",
                entries=[Entry(id="e3", lines=[Line(id="l4", text="Python")])],
            ),
            Section(
                id="s4",
                kind="projects",
                title="Hidden Projects",
                hidden=True,
                entries=[Entry(id="e4", lines=[Line(id="l5", text="Built a CLI tool in Go.")])],
            ),
        ],
    )


def test_verified_rewrite_has_no_flags():
    doc = _sample_doc()
    raw = [
        _RawEdit(
            target_id="l2",
            new_text="Built Python API endpoints for internal reporting workflows.",
            reason="Clearer action wording",
            jd_requirement="Python API development",
        )
    ]
    out = validate_and_verify_edits(doc, raw, jd_terms=["Python", "Kubernetes"])
    assert len(out) == 1
    assert out[0].status == "verified"
    assert out[0].flags == []
    assert out[0].op == "rewrite"


def test_planted_number_term_strength_and_placeholder_are_flagged():
    doc = _sample_doc()
    raw = [
        _RawEdit(
            target_id="l2",
            new_text="Architected Kubernetes APIs cutting latency by 40% [add baseline].",
        )
    ]
    out = validate_and_verify_edits(doc, raw, jd_terms=["Kubernetes"])
    assert len(out) == 1
    assert out[0].status == "needs_review"
    codes = {f.code for f in out[0].flags}
    assert "placeholder" in codes
    assert "number" in codes
    assert "term" in codes
    assert "strength" in codes


def test_drops_invalid_duplicate_empty_noop_skills_and_hidden_targets():
    doc = _sample_doc()
    raw = [
        _RawEdit(target_id="unknown", new_text="New text"),
        _RawEdit(target_id="l4", new_text="Python 3"),  # skills excluded
        _RawEdit(target_id="l5", new_text="Built a fast CLI tool in Go."),  # hidden excluded
        _RawEdit(target_id="l3", new_text="   "),  # empty
        _RawEdit(target_id="l3", new_text="Wrote SQL queries to inspect billing records."),  # no-op
        _RawEdit(target_id="l3", new_text="Wrote SQL queries for billing analysis."),  # valid
        _RawEdit(target_id="l3", new_text="Duplicate target should be dropped."),  # duplicate
    ]
    out = validate_and_verify_edits(doc, raw, jd_terms=["SQL"])
    assert [e.target_id for e in out] == ["l3"]
    assert out[0].new_text == "Wrote SQL queries for billing analysis."


def test_tailor_resume_validates_jd():
    doc = _sample_doc()
    with pytest.raises(TailorValidationError):
        tailor_resume(doc, "too short")
    with pytest.raises(TailorValidationError):
        tailor_resume(doc, "a" * (MAX_JD_CHARS + 1))


def test_tailor_resume_calls_generate_and_verifies():
    doc = _sample_doc()
    mock_resp = _TailorResponse(
        jd_terms=["Python", "Docker"],
        edits=[
            _RawEdit(
                target_id="l1",
                new_text="Backend developer focused on Python and FastAPI REST APIs.",
                reason="Highlights Python and FastAPI",
                jd_requirement="Python REST APIs",
            )
        ],
    )
    with patch("core.tailor.generate", return_value=mock_resp) as gen:
        result = tailor_resume(doc, "Looking for a Backend Developer skilled in Python, FastAPI, and Docker.")
    assert gen.called
    assert result.jd_terms == ["Python", "Docker"]
    assert len(result.edits) == 1
    assert result.edits[0].status == "verified"
