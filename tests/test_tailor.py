"""Unit tests for core.tailor (Phase 4: rewrite-only suggestions & validation)."""
from unittest.mock import patch

import pytest

from core.tailor import (
    MAX_ANSWERS,
    MAX_JD_CHARS,
    GapQuestion,
    TailorValidationError,
    _RawEdit,
    _TailorResponse,
    tailor_resume,
    validate_and_verify_edits,
)
from core.tailor_schemas import Answer, Entry, Line, ResumeDoc, Section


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


def test_add_edit_requires_has_it_true_answer():
    doc = _sample_doc()
    ans_yes = Answer(id="a1", skill="Docker", has_it=True, detail="Containerized FastAPI services with Docker")
    ans_no = Answer(id="a2", skill="Kafka", has_it=False, detail="Never used")

    raw = [
        _RawEdit(op="add", target_id="e2", new_text="Used Docker in production.", answer_ids=[]),  # no answer -> drop
        _RawEdit(op="add", target_id="e2", new_text="Built Kafka pipelines.", answer_ids=["a2"]),  # has_it=False -> drop
        _RawEdit(op="add", target_id="e2", new_text="Containerized FastAPI services with Docker.", answer_ids=["a1"]),
    ]
    out = validate_and_verify_edits(doc, raw, jd_terms=["Docker", "Kafka"], answers=[ans_yes, ans_no])
    assert len(out) == 1
    assert out[0].op == "add"
    assert out[0].target_id == "e2"
    assert out[0].status == "verified"


def test_reorder_and_remove_validation():
    doc = _sample_doc()
    raw = [
        _RawEdit(op="reorder", target_id="e2", order=["l2"]),  # missing l3 -> drop
        _RawEdit(op="reorder", target_id="e2", order=["l2", "l3"]),  # unchanged -> drop
        _RawEdit(op="reorder", target_id="e2", order=["l3", "l2"]),  # valid permutation
        _RawEdit(op="remove", target_id="missing_id"),  # unknown -> drop
        _RawEdit(op="remove", target_id="l3", reason="Less relevant"),  # valid
    ]
    out = validate_and_verify_edits(doc, raw)
    assert [(e.op, e.target_id) for e in out] == [("reorder", "e2"), ("remove", "l3")]
    assert out[0].order == ["l3", "l2"]
    assert all(e.status == "verified" for e in out)


def test_gaps_filtered_against_answered_skills_and_terms_filtered_to_jd():
    doc = _sample_doc()
    ans = Answer(id="a1", skill="Docker", has_it=True, detail="Used Docker locally")
    mock_resp = _TailorResponse(
        jd_terms=["Python", "Docker", "HallucinatedTool"],
        gaps=[
            GapQuestion(skill="Docker", question="Have you used Docker?"),  # already answered -> drop
            GapQuestion(skill="Terraform", question="Have you used Terraform?"),  # keep
        ],
        edits=[],
    )
    with patch("core.tailor.generate", return_value=mock_resp):
        result = tailor_resume(doc, "Seeking Python engineer with Docker and Terraform experience.", answers=[ans])
    assert result.jd_terms == ["Python", "Docker"]
    assert [g.skill for g in result.gaps] == ["Terraform"]


def test_too_many_answers_raises_validation_error():
    doc = _sample_doc()
    many = [Answer(id=f"a{i}", skill=f"Skill{i}", has_it=False) for i in range(MAX_ANSWERS + 1)]
    with pytest.raises(TailorValidationError):
        tailor_resume(doc, "Looking for a backend developer skilled in Python and SQL.", answers=many)


def test_raw_edit_accepts_null_optional_fields():
    resp = _TailorResponse.model_validate_json(
        '{"jd_terms": ["Python"], "gaps": [], "edits": ['
        '{"op": "remove", "target_id": "l3", "new_text": null, "order": null, "reason": "Off-topic", "jd_requirement": null, "answer_ids": null}'
        ']}'
    )
    out = validate_and_verify_edits(_sample_doc(), resp.edits, jd_terms=resp.jd_terms)
    assert len(out) == 1
    assert out[0].op == "remove"
    assert out[0].jd_requirement == ""


