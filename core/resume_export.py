"""Generate editable single-column DOCX resumes using python-docx.

Supports all five Resume Tailor templates (ledger, slate, tight, margin, split),
skips hidden sections, and maps browser fonts to Word-compatible equivalents:
  - carlito          -> Calibri
  - liberation_sans  -> Arial
  - liberation_serif -> Times New Roman

Note: DOCX layout depends on the app opening it (Word, Google Docs, LibreOffice)
and may differ slightly from the browser preview.
"""
import io

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

from core.tailor_schemas import DesignSettings, ResumeDoc, Section

DOCX_FONT_MAP = {
    "carlito": "Calibri",
    "liberation_sans": "Arial",
    "liberation_serif": "Times New Roman",
}

PAPER_SIZES_MM = {
    "a4": (210.0, 297.0),
    "letter": (215.9, 279.4),
}

INK = RGBColor(0x1D, 0x1D, 0x1F)
SOFT = RGBColor(0x55, 0x55, 0x5B)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)


def _hex_to_rgb(value: str) -> RGBColor:
    raw = (value or "").strip().lstrip("#")
    if len(raw) == 6:
        try:
            return RGBColor(int(raw[0:2], 16), int(raw[2:4], 16), int(raw[4:6], 16))
        except ValueError:
            pass
    return RGBColor(0x2B, 0x24, 0x1D)


def _set_paragraph_border(paragraph, side: str, color_hex: str, size: str = "6", val: str = "single") -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = p_pr.find(qn("w:pBdr"))
    if p_bdr is None:
        p_bdr = OxmlElement("w:pBdr")
        p_pr.append(p_bdr)
    edge = OxmlElement(f"w:{side}")
    edge.set(qn("w:val"), val)
    edge.set(qn("w:sz"), size)
    edge.set(qn("w:space"), "3")
    edge.set(qn("w:color"), color_hex.lstrip("#").upper())
    p_bdr.append(edge)


def _set_paragraph_shading(paragraph, fill_hex: str) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill_hex.lstrip("#").upper())
    p_pr.append(shd)


def _set_run_font(run, font_name: str, size_pt: float, color: RGBColor, bold: bool = False) -> None:
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.font.color.rgb = color
    run.bold = bold
    r_pr = run._r.get_or_add_rPr()
    r_fonts = r_pr.find(qn("w:rFonts"))
    if r_fonts is None:
        r_fonts = OxmlElement("w:rFonts")
        r_pr.append(r_fonts)
    r_fonts.set(qn("w:ascii"), font_name)
    r_fonts.set(qn("w:hAnsi"), font_name)
    r_fonts.set(qn("w:cs"), font_name)


def _add_section_block(
    document: Document,
    section: Section,
    design: DesignSettings,
    font_name: str,
    accent: RGBColor,
    content_width_mm: float,
    compact: bool = False,
) -> None:
    heading_p = document.add_paragraph()
    heading_p.paragraph_format.space_before = Pt(min(design.sectionGapPt, 9) if compact else design.sectionGapPt)
    heading_p.paragraph_format.space_after = Pt(2 if compact else 4)
    heading_p.paragraph_format.keep_with_next = True
    h_run = heading_p.add_run(section.title.upper())
    _set_run_font(h_run, font_name, max(9.0, design.sizePt - 0.5), accent, bold=True)

    if design.id in ("ledger", "classic", "exec"):
        _set_paragraph_border(heading_p, "bottom", "C9C9CE", size="4", val="single")
    elif design.id == "slate":
        _set_paragraph_border(heading_p, "bottom", "D8D8DC", size="4", val="single")
    elif design.id == "margin":
        _set_paragraph_border(heading_p, "top", "DEDEE2", size="4", val="single")
    elif design.id == "bold":
        _set_paragraph_border(heading_p, "left", design.accent.lstrip("#"), size="12", val="single")

    for entry in section.entries:
        if entry.heading or entry.meta:
            ep = document.add_paragraph()
            ep.paragraph_format.space_before = Pt(2 if compact else 4)
            ep.paragraph_format.space_after = Pt(1)
            ep.paragraph_format.keep_with_next = True
            ep.paragraph_format.line_spacing = 1.15 if compact else design.lineHeight

            if design.dateAlign == "right" and entry.heading and entry.meta:
                ep.paragraph_format.tab_stops.add_tab_stop(Mm(content_width_mm), WD_TAB_ALIGNMENT.RIGHT)
                r1 = ep.add_run(entry.heading)
                _set_run_font(r1, font_name, design.sizePt, INK, bold=True)
                r2 = ep.add_run("\t" + entry.meta)
                _set_run_font(r2, font_name, max(8.5, design.sizePt - 1.0), SOFT, bold=False)
            else:
                if entry.heading:
                    r1 = ep.add_run(entry.heading)
                    _set_run_font(r1, font_name, design.sizePt, INK, bold=True)
                if entry.meta:
                    sep = " · " if entry.heading else ""
                    r2 = ep.add_run(sep + entry.meta)
                    _set_run_font(r2, font_name, max(8.5, design.sizePt - 1.0), SOFT, bold=False)

        lines = [ln.text for ln in entry.lines if ln.text and ln.text.strip()]
        if not lines:
            continue

        if section.kind == "skills":
            sp = document.add_paragraph()
            sp.paragraph_format.space_before = Pt(0)
            sp.paragraph_format.space_after = Pt(2 if compact else 3)
            sp.paragraph_format.line_spacing = 1.2 if compact else design.lineHeight
            r = sp.add_run(" · ".join(lines))
            _set_run_font(r, font_name, design.sizePt, INK)
        elif section.kind == "summary":
            for text in lines:
                sp = document.add_paragraph()
                sp.paragraph_format.space_before = Pt(0)
                sp.paragraph_format.space_after = Pt(2)
                sp.paragraph_format.line_spacing = 1.2 if compact else design.lineHeight
                r = sp.add_run(text)
                _set_run_font(r, font_name, design.sizePt, INK)
        else:
            for text in lines:
                bp = document.add_paragraph(style="List Bullet")
                bp.paragraph_format.space_before = Pt(0)
                bp.paragraph_format.space_after = Pt(1 if compact else 2)
                bp.paragraph_format.line_spacing = 1.18 if compact else design.lineHeight
                r = bp.add_run(text)
                _set_run_font(r, font_name, design.sizePt, INK)


def build_resume_docx(doc: ResumeDoc, design: DesignSettings) -> bytes:
    """Build an ATS-friendly single-column DOCX matching the Resume Tailor design settings."""
    document = Document()
    compact = design.id == "tight"
    margin_mm = min(design.marginMm, 13.0) if compact else design.marginMm
    paper_w, paper_h = PAPER_SIZES_MM.get(design.paper, PAPER_SIZES_MM["a4"])
    content_width_mm = max(80.0, paper_w - 2 * margin_mm)

    sec = document.sections[0]
    sec.page_width = Mm(paper_w)
    sec.page_height = Mm(paper_h)
    sec.top_margin = Mm(margin_mm)
    sec.bottom_margin = Mm(margin_mm)
    sec.left_margin = Mm(margin_mm)
    sec.right_margin = Mm(margin_mm)

    font_name = DOCX_FONT_MAP.get(design.font, "Calibri")
    accent = _hex_to_rgb(design.accent)
    accent_hex = (design.accent or "#2b241d").lstrip("#")

    # Header block (name + contact)
    name_p = document.add_paragraph()
    name_p.paragraph_format.space_before = Pt(0)
    name_p.paragraph_format.space_after = Pt(2)
    name_p.paragraph_format.keep_with_next = True
    name_color = WHITE if design.id == "slate" else accent
    name_size = design.sizePt * (1.9 if compact else 2.2)
    nr = name_p.add_run(doc.name or "Your Name")
    _set_run_font(nr, font_name, name_size, name_color, bold=True)

    if design.id == "slate":
        _set_paragraph_shading(name_p, accent_hex)

    if doc.contact:
        cp = document.add_paragraph()
        cp.paragraph_format.space_before = Pt(0)
        cp.paragraph_format.space_after = Pt(6 if compact else 10)
        if design.id == "tight":
            cp.alignment = WD_ALIGN_PARAGRAPH.LEFT
        contact_text = "  |  ".join(c for c in doc.contact if c.strip())
        cr = cp.add_run(contact_text)
        _set_run_font(cr, font_name, max(8.5, design.sizePt - 1.0), WHITE if design.id == "slate" else SOFT)
        if design.id == "slate":
            _set_paragraph_shading(cp, accent_hex)
        elif design.id == "ledger":
            _set_paragraph_border(cp, "bottom", accent_hex, size="10", val="double")
        elif design.id == "tight":
            _set_paragraph_border(cp, "bottom", accent_hex, size="8", val="single")
    elif design.id == "ledger":
        _set_paragraph_border(name_p, "bottom", accent_hex, size="10", val="double")
    elif design.id == "tight":
        _set_paragraph_border(name_p, "bottom", accent_hex, size="8", val="single")

    # Resolve section ordering from design.layout when present; otherwise use template defaults.
    visible_sections = [s for s in doc.sections if not s.hidden]
    if design.id == "split":
        side_kinds = {"skills", "education", "certifications", "achievements"}
        by_id = {s.id: s for s in visible_sections}
        if design.layout:
            main_ids = [sid for sid in design.layout.get("main", []) if sid in by_id]
            side_ids = [sid for sid in design.layout.get("sidebar", []) if sid in by_id and sid not in main_ids]
            seen = set(main_ids) | set(side_ids)
            for s in visible_sections:
                if s.id in seen:
                    continue
                if s.kind in side_kinds:
                    side_ids.append(s.id)
                else:
                    main_ids.append(s.id)
            visible_sections = [by_id[sid] for sid in main_ids + side_ids]
        else:
            visible_sections = [s for s in visible_sections if s.kind not in side_kinds] + [
                s for s in visible_sections if s.kind in side_kinds
            ]
    elif design.layout and design.layout.get("main"):
        by_id = {s.id: s for s in visible_sections}
        ordered_ids = [sid for sid in design.layout.get("main", []) if sid in by_id]
        ordered_ids += [sid for sid in design.layout.get("sidebar", []) if sid in by_id and sid not in ordered_ids]
        seen = set(ordered_ids)
        ordered_ids += [s.id for s in visible_sections if s.id not in seen]
        visible_sections = [by_id[sid] for sid in ordered_ids]

    for section in visible_sections:
        _add_section_block(
            document,
            section,
            design,
            font_name,
            accent,
            content_width_mm,
            compact=compact,
        )

    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()
