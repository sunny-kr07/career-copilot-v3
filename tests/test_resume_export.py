import io

from docx import Document

from core.resume_export import build_resume_docx
from core.tailor_schemas import DesignSettings, Entry, Line, ResumeDoc, Section


def _one_page_doc() -> ResumeDoc:
    return ResumeDoc(
        name="José Álvarez",
        contact=["jose.alvarez@example.com", "Madrid, Spain", "linkedin.com/in/jose-alvarez"],
        sections=[
            Section(
                id="s1",
                kind="summary",
                title="Summary",
                entries=[Entry(id="e1", lines=[Line(id="l1", text="Full-stack engineer focused on Python & TypeScript APIs.")])],
            ),
            Section(
                id="s2",
                kind="skills",
                title="Technical Skills",
                entries=[Entry(id="e2", heading="Languages", lines=[Line(id="l2", text="Python"), Line(id="l3", text="C++"), Line(id="l4", text="SQL")])],
            ),
            Section(
                id="s3",
                kind="experience",
                title="Experience",
                entries=[
                    Entry(
                        id="e3",
                        heading="Backend Engineer, Solis Labs",
                        meta="2023 - Present",
                        lines=[Line(id="l5", text="Built REST APIs for <b>internal</b> reporting & analytics.")],
                    )
                ],
            ),
            Section(
                id="s4",
                kind="other",
                title="Hidden Notes",
                hidden=True,
                entries=[Entry(id="e4", lines=[Line(id="l6", text="SHOULD NOT APPEAR IN EXPORT")])],
            ),
        ],
    )


def _two_page_doc() -> ResumeDoc:
    entries = [
        Entry(
            id=f"e{i}",
            heading=f"Software Engineer {i}, Example Corp",
            meta=f"20{15 + (i % 10)} - 20{16 + (i % 10)}",
            lines=[
                Line(id=f"l{i}_a", text=f"Built distributed service module {i} in Python and PostgreSQL handling 10k requests/day."),
                Line(id=f"l{i}_b", text=f"Automated CI/CD deployment checks and integration tests for release {i}."),
                Line(id=f"l{i}_c", text=f"Reduced query latency on reporting endpoint {i} with composite indexes."),
            ],
        )
        for i in range(1, 14)
    ]
    return ResumeDoc(
        name="Aarav Nair",
        contact=["aarav@example.com", "Bengaluru, India"],
        sections=[
            Section(id="s1", kind="experience", title="Work Experience", entries=entries),
            Section(
                id="s2",
                kind="skills",
                title="Technical Skills",
                entries=[Entry(id="es", lines=[Line(id="ls1", text="Python"), Line(id="ls2", text="Docker")])],
            ),
            Section(
                id="s3",
                kind="education",
                title="Education",
                entries=[Entry(id="ee", heading="B.Tech Computer Science", meta="2014 - 2018")],
            ),
        ],
    )


def _read_docx_text(data: bytes) -> str:
    doc = Document(io.BytesIO(data))
    return "\n".join(p.text for p in doc.paragraphs)


def test_all_five_templates_export_one_and_two_page_docx():
    for tid in ("ledger", "slate", "tight", "margin", "split"):
        for doc in (_one_page_doc(), _two_page_doc()):
            design = DesignSettings(id=tid)
            raw = build_resume_docx(doc, design)
            assert raw[:2] == b"PK"  # valid DOCX zip container
            text = _read_docx_text(raw)
            assert doc.name in text
            assert "SHOULD NOT APPEAR IN EXPORT" not in text
            assert "Python ·" in text or "Python" in text


def test_split_puts_main_sections_before_sidebar_in_docx():
    doc = _two_page_doc()
    raw = build_resume_docx(doc, DesignSettings(id="split"))
    text = _read_docx_text(raw)
    assert text.index("WORK EXPERIENCE") < text.index("TECHNICAL SKILLS") < text.index("EDUCATION")


def test_unicode_markup_and_right_tab_stops_preserved():
    doc = _one_page_doc()
    raw = build_resume_docx(doc, DesignSettings(id="ledger", dateAlign="right"))
    text = _read_docx_text(raw)
    assert "José Álvarez" in text
    assert "<b>internal</b>" in text
    assert "Backend Engineer, Solis Labs\t2023 - Present" in text


def test_empty_sections_do_not_crash():
    doc = ResumeDoc(name="Empty Test", contact=[], sections=[Section(id="s1", kind="other", title="Empty", entries=[])])
    raw = build_resume_docx(doc, DesignSettings(id="ledger"))
    assert raw[:2] == b"PK"


def test_api_export_route_returns_docx():
    from fastapi.testclient import TestClient

    from api.server import app

    client = TestClient(app)
    resp = client.post(
        "/api/resume/export",
        json={"doc": _one_page_doc().model_dump(), "design": DesignSettings(id="slate").model_dump()},
    )
    assert resp.status_code == 200
    assert resp.content[:2] == b"PK"
    assert "attachment;" in resp.headers.get("content-disposition", "")


def test_custom_layout_regions_change_export_order_without_losing_sections():
    doc = _two_page_doc()
    # Move Skills into main ahead of Work Experience, and keep Education in sidebar
    custom_layout = {"main": ["s2", "s1"], "sidebar": ["s3"]}
    raw_split = build_resume_docx(doc, DesignSettings(id="split", layout=custom_layout))
    text_split = _read_docx_text(raw_split)
    assert text_split.index("TECHNICAL SKILLS") < text_split.index("WORK EXPERIENCE") < text_split.index("EDUCATION")

    # Switching to a single-column template (ledger) keeps ALL sections
    raw_ledger = build_resume_docx(doc, DesignSettings(id="ledger", layout=custom_layout))
    text_ledger = _read_docx_text(raw_ledger)
    for title in ("TECHNICAL SKILLS", "WORK EXPERIENCE", "EDUCATION"):
        assert title in text_ledger
