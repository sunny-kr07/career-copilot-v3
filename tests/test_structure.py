import pytest

from core.structure import (
    MAX_LINE_CHARS,
    MAX_LINES,
    StructureError,
    StructureValidationError,
    _EntryPlan,
    _SectionPlan,
    _StructurePlan,
    build_doc_from_plan,
    prepare_lines,
    structure_resume,
)


def test_wrapped_bullets_and_all_sections_placed():
    lines = [
        "Aarav Nair",
        "aarav@example.com | Bengaluru",
        "Work Experience",
        "Software Engineer",
        "Acme Corp | 2024 - 2026",
        "Built REST APIs using FastAPI",
        "serving 1,200 daily users.",
        "Wrote pytest tests.",
        "Certifications",
        "AWS Cloud Practitioner",
        "Achievements",
        "Hackathon finalist (2024)",
    ]
    plan = _StructurePlan(
        name_line=0,
        contact_lines=[1],
        sections=[
            _SectionPlan(
                kind="experience",
                title_line=2,
                entries=[
                    _EntryPlan(
                        heading_lines=[3],
                        meta_lines=[4],
                        lines=[[5, 6], [7]],
                    )
                ],
            ),
            _SectionPlan(
                kind="certifications",
                title_line=8,
                entries=[_EntryPlan(heading_lines=[], meta_lines=[], lines=[[9]])],
            ),
            _SectionPlan(
                kind="achievements",
                title_line=10,
                entries=[_EntryPlan(heading_lines=[], meta_lines=[], lines=[[11]])],
            ),
        ],
    )
    res = build_doc_from_plan(lines, plan)
    assert res.unplaced == []
    assert res.doc.name == "Aarav Nair"
    assert res.doc.contact == ["aarav@example.com", "Bengaluru"]
    exp = res.doc.sections[0]
    assert exp.kind == "experience"
    assert exp.title == "Work Experience"
    assert exp.entries[0].heading == "Software Engineer"
    assert exp.entries[0].meta == "Acme Corp | 2024 - 2026"
    assert [ln.text for ln in exp.entries[0].lines] == [
        "Built REST APIs using FastAPI serving 1,200 daily users.",
        "Wrote pytest tests.",
    ]
    assert [s.kind for s in res.doc.sections] == ["experience", "certifications", "achievements"]

    # Server-assigned IDs are non-empty and unique across sections/entries/lines
    all_ids = (
        [s.id for s in res.doc.sections]
        + [e.id for s in res.doc.sections for e in s.entries]
        + [ln.id for s in res.doc.sections for e in s.entries for ln in e.lines]
    )
    assert all(all_ids)
    assert len(all_ids) == len(set(all_ids))


def test_duplicate_and_out_of_range_indices_ignored_and_unused_reported():
    lines = ["Name", "email@example.com", "Skills", "Python, SQL", "Unused note"]
    plan = _StructurePlan(
        name_line=0,
        contact_lines=[1, 0, 99, -1],  # 0 duplicate, 99 and -1 out of range
        sections=[
            _SectionPlan(
                kind="skills",
                title_line=2,
                entries=[
                    _EntryPlan(
                        heading_lines=[],
                        meta_lines=[],
                        lines=[[3, 3, 42]],  # 3 duplicate, 42 out of range
                    )
                ],
            )
        ],
    )
    res = build_doc_from_plan(lines, plan)
    assert res.doc.name == "Name"
    assert res.doc.contact == ["email@example.com"]
    assert [ln.text for ln in res.doc.sections[0].entries[0].lines] == ["Python", "SQL"]
    assert res.unplaced == ["Unused note"]


def test_empty_meta_lines_allowed_and_default_title_used():
    lines = ["Python, Docker, SQL"]
    plan = _StructurePlan(
        sections=[
            _SectionPlan(
                kind="skills",
                title_line=None,
                entries=[_EntryPlan(heading_lines=[], meta_lines=[], lines=[[0]])],
            )
        ]
    )
    res = build_doc_from_plan(lines, plan)
    assert res.doc.sections[0].title == "Technical Skills"
    assert res.doc.sections[0].entries[0].meta == ""
    assert res.unplaced == []


def test_long_line_splits_at_sentence_boundary_without_losing_text():
    s1 = "First sentence " + ("alpha " * 90).strip() + "."
    s2 = "Second sentence " + ("beta " * 90).strip() + "."
    long_line = f"{s1} {s2}"
    assert len(long_line) > MAX_LINE_CHARS

    parts = prepare_lines(long_line)
    assert len(parts) == 2
    assert all(len(p) <= MAX_LINE_CHARS for p in parts)
    assert " ".join(parts) == long_line


def test_long_line_without_sentence_boundary_splits_at_space():
    long_line = " ".join(["word"] * 300)
    assert len(long_line) > MAX_LINE_CHARS

    parts = prepare_lines(long_line)
    assert len(parts) >= 2
    assert all(len(p) <= MAX_LINE_CHARS for p in parts)
    assert " ".join(parts) == long_line


def test_prepare_lines_limits():
    with pytest.raises(StructureValidationError):
        prepare_lines("   \n\n  ")
    with pytest.raises(StructureValidationError):
        prepare_lines("x" * 30_001)
    with pytest.raises(StructureValidationError):
        prepare_lines("\n".join(f"Line {i}" for i in range(MAX_LINES + 1)))


def test_structure_resume_uses_generate_and_propagates_error(monkeypatch):
    def fake_ok(model_cls, system, user, **kwargs):
        assert "[0] Jane Doe" in user
        return _StructurePlan(name_line=0, contact_lines=[1])

    monkeypatch.setattr("core.structure.generate", fake_ok)
    res = structure_resume("Jane Doe\njane@example.com\nExtra line")
    assert res.doc.name == "Jane Doe"
    assert res.doc.contact == ["jane@example.com"]
    assert res.unplaced == ["Extra line"]

    def fake_fail(*args, **kwargs):
        raise StructureError("model unavailable")

    monkeypatch.setattr("core.structure.generate", fake_fail)
    with pytest.raises(StructureError):
        structure_resume("Jane Doe\njane@example.com")


def test_api_structure_route_success_and_422(monkeypatch):
    from fastapi.testclient import TestClient

    from api.server import app

    def fake_ok(model_cls, system, user, **kwargs):
        return _StructurePlan(name_line=0, contact_lines=[1])

    monkeypatch.setattr("core.structure.generate", fake_ok)
    client = TestClient(app)

    ok = client.post("/api/resume/structure", json={"resume": "Jane Doe\njane@example.com\nSummary line"})
    assert ok.status_code == 200
    body = ok.json()
    assert body["doc"]["name"] == "Jane Doe"
    assert body["unplaced"] == ["Summary line"]

    empty = client.post("/api/resume/structure", json={"resume": "   "})
    assert empty.status_code == 422


def test_strip_leading_bullet_preserves_negative_percent():
    from core.structure import strip_leading_bullet

    assert strip_leading_bullet("• – Built REST APIs") == "Built REST APIs"
    assert strip_leading_bullet("◦ Implemented CI/CD") == "Implemented CI/CD"
    assert strip_leading_bullet("▪ Used Power BI") == "Used Power BI"
    assert strip_leading_bullet("- Wrote tests") == "Wrote tests"
    assert strip_leading_bullet("– Tuned SQL") == "Tuned SQL"
    assert strip_leading_bullet("— Led migration") == "Led migration"
    assert strip_leading_bullet("* Added caching") == "Added caching"
    assert strip_leading_bullet("-5% latency regression fixed") == "-5% latency regression fixed"
    assert strip_leading_bullet("• -5% latency") == "-5% latency"


def test_skills_split_preserves_multiword_and_categories():
    from core.structure import parse_skill_line

    label, items = parse_skill_line("Languages: Power BI, Star Schema, C++, .NET, CI/CD")
    assert label == "Languages"
    assert items == ["Power BI", "Star Schema", "C++", ".NET", "CI/CD"]

    label2, items2 = parse_skill_line("• SQL | Python • Docker; Git")
    assert label2 == ""
    assert items2 == ["SQL", "Python", "Docker", "Git"]


def test_skills_no_limit_and_double_bullet_stripped_in_doc():
    many = ", ".join(["Power BI", "Star Schema", "C++", "Python", "SQL", "Docker", "Git", "Redis"])
    lines = ["Skills", many, "Experience", "• – Cut error rate by -5%."]
    plan = _StructurePlan(
        sections=[
            _SectionPlan(kind="skills", title_line=0, entries=[_EntryPlan(lines=[[1]])]),
            _SectionPlan(kind="experience", title_line=2, entries=[_EntryPlan(lines=[[3]])]),
        ]
    )
    res = build_doc_from_plan(lines, plan)
    skills = [ln.text for ln in res.doc.sections[0].entries[0].lines]
    assert skills == ["Power BI", "Star Schema", "C++", "Python", "SQL", "Docker", "Git", "Redis"]
    assert res.doc.sections[1].entries[0].lines[0].text == "Cut error rate by -5%."


def test_verify_skill_split_rejects_changes_or_reordering():
    from core.structure import verify_skill_split

    original = "Power BI Star Schema C++"
    assert verify_skill_split(original, ["Power BI", "Star Schema", "C++"]) == [
        "Power BI",
        "Star Schema",
        "C++",
    ]
    # Reordered -> rejected, returns original
    assert verify_skill_split(original, ["C++", "Power BI", "Star Schema"]) == [original]
    # Renamed / added -> rejected, returns original
    assert verify_skill_split(original, ["PowerBI", "Star Schema", "C++", "SQL"]) == [original]


def test_contact_stray_in_removed_only_next_to_handle():
    from core.structure import clean_contact_line

    # Stray standalone icon token adjacent to profile handle -> removed
    assert clean_contact_line("alex@example.com | in linkedin.com/in/alex-morgan") == (
        "alex@example.com | linkedin.com/in/alex-morgan"
    )
    assert clean_contact_line("in | alex-morgan") == "alex-morgan"
    assert clean_contact_line("alex@example.com | in | alex-morgan") == "alex@example.com | alex-morgan"

    # Must NOT change URL path, degree wording, or non-handle phrases
    assert clean_contact_line("linkedin.com/in/alex-morgan") == "linkedin.com/in/alex-morgan"
    assert clean_contact_line("Bachelor in Science") == "Bachelor in Science"
    assert clean_contact_line("Engineer in Bengaluru") == "Engineer in Bengaluru"


def test_contact_standalone_in_line_dropped_only_in_contact_block():
    lines = [
        "Alex Morgan",
        "in",
        "linkedin.com/in/alex-morgan",
        "Education",
        "Bachelor in Science",
    ]
    plan = _StructurePlan(
        name_line=0,
        contact_lines=[1, 2],
        sections=[
            _SectionPlan(
                kind="education",
                title_line=3,
                entries=[_EntryPlan(heading_lines=[4], meta_lines=[], lines=[])],
            )
        ],
    )
    res = build_doc_from_plan(lines, plan)
    assert res.doc.contact == ["linkedin.com/in/alex-morgan"]
    assert res.doc.sections[0].entries[0].heading == "Bachelor in Science"


def test_certificate_heading_joins_across_dangling_connectors():
    lines = [
        "Certifications",
        "GenAI Powered Data Analytics Job Simulation by",
        "TataGroup (via Forage)",
        "2025",
        "Certificate of",
        "Cloud Foundations",
    ]
    plan = _StructurePlan(
        sections=[
            _SectionPlan(
                kind="certifications",
                title_line=0,
                entries=[
                    _EntryPlan(heading_lines=[1], meta_lines=[2, 3], lines=[]),
                    _EntryPlan(heading_lines=[4], meta_lines=[], lines=[[5]]),
                ],
            )
        ]
    )
    res = build_doc_from_plan(lines, plan)
    e1, e2 = res.doc.sections[0].entries
    assert e1.heading == "GenAI Powered Data Analytics Job Simulation by TataGroup (via Forage)"
    assert e1.meta == "2025"
    assert e2.heading == "Certificate of Cloud Foundations"
    assert e2.lines == []


def test_heading_without_connector_is_not_merged():
    lines = ["Certifications", "AWS Cloud Practitioner", "Amazon Web Services"]
    plan = _StructurePlan(
        sections=[
            _SectionPlan(
                kind="certifications",
                title_line=0,
                entries=[_EntryPlan(heading_lines=[1], meta_lines=[2], lines=[])],
            )
        ]
    )
    res = build_doc_from_plan(lines, plan)
    entry = res.doc.sections[0].entries[0]
    assert entry.heading == "AWS Cloud Practitioner"
    assert entry.meta == "Amazon Web Services"


def test_split_contact_items_handles_mixed_separators_and_pua_icons():
    from core.structure import split_contact_items

    raw = [
        "\uf095 +91 98765 43210 • \uf0e0 alex@example.com · in linkedin.com/in/alex-morgan",
        "in | github.com/alex-morgan | Pune, India",
        "alex@example.com",  # duplicate
    ]
    assert split_contact_items(raw) == [
        "+91 98765 43210",
        "alex@example.com",
        "linkedin.com/in/alex-morgan",
        "github.com/alex-morgan",
        "Pune, India",
    ]


def test_extract_contact_details_and_merge():
    from core.structure import extract_contact_details, merge_extracted_contacts

    text = (
        "Alex Morgan\n"
        "Bengaluru, India | +91 98765 43210 | alex.morgan@example.com\n"
        "https://www.linkedin.com/in/alex-morgan/ | https://github.com/alexm-dev\n"
        "Education: B.Tech 2020 - 2024\n"
    )
    found = extract_contact_details(text)
    assert found == {
        "email": "alex.morgan@example.com",
        "phone": "+91 98765 43210",
        "linkedin": "linkedin.com/in/alex-morgan",
        "github": "github.com/alexm-dev",
    }
    merged = merge_extracted_contacts(["Bengaluru, India"], text)
    assert merged == [
        "Bengaluru, India",
        "+91 98765 43210",
        "alex.morgan@example.com",
        "linkedin.com/in/alex-morgan",
        "github.com/alexm-dev",
    ]
    # Re-merging should not duplicate anything
    assert merge_extracted_contacts(merged, text) == merged


def test_phone_and_email_formats_and_combined_contact_line():
    from core.structure import extract_contact_details, merge_extracted_contacts

    for phone in ("9876543210", "+91 9876543210", "+91-98765-43210", "(555) 123-4567"):
        res = extract_contact_details(f"Alex\n{phone}\nalex@example.com\n2022 - 2026\n")
        assert res["phone"] == phone, f"Failed for {phone}: {res}"
        assert res["email"] == "alex@example.com"

    # Year ranges alone must never be misread as phone numbers
    assert "phone" not in extract_contact_details("B.Tech 2022 - 2026\nIntern 03 / 2026 - 04 / 2026")

    # Combined/labeled contact string must be broken into standalone items
    merged = merge_extracted_contacts(
        ["Phone: +91 9876543210 Email: alex@example.com"],
        "Phone: +91 9876543210 Email: alex@example.com",
    )
    assert "+91 9876543210" in merged
    assert "alex@example.com" in merged
