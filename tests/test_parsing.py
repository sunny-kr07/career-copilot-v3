import io

from docx import Document
from docx.oxml import parse_xml
from reportlab.pdfgen import canvas

from core.parsing import extract_text


def pdf(draw) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=(595, 842))
    draw(c)
    c.save()
    return buf.getvalue()


def test_single_column_pdf():
    def draw(c):
        lines = [
            "Aarav Nair",
            "aarav@example.com | Bengaluru, India",
            "Summary",
            "Backend engineer focused on Python web APIs and PostgreSQL databases.",
            "Experience",
            "Software Engineer at Example Labs",
            "Built REST endpoints in FastAPI serving 1,200 daily users.",
            "Wrote automated tests covering core checkout flows.",
        ]
        for i, line in enumerate(lines):
            c.drawString(40, 800 - i * 18, line)

    text = extract_text(pdf(draw), "single.pdf")
    assert text.index("Aarav Nair") < text.index("Summary") < text.index("Experience")
    assert "serving 1,200 daily users." in text


def test_two_columns_are_not_interleaved():
    def draw(c):
        c.drawString(40, 800, "Alex Morgan, Backend Engineer with a long headline across the whole page")
        for i in range(12):
            c.drawString(40, 760 - i * 16, f"Left skill number {i} Python")
            c.drawString(320, 760 - i * 16, f"Right job number {i} built APIs")

    text = extract_text(pdf(draw), "two_col.pdf")
    assert text.index("Alex Morgan") < text.index("Left skill number 0")
    assert text.index("Left skill number 11") < text.index("Right job number 0")


def test_right_aligned_dates_stay_on_their_line():
    def draw(c):
        for i in range(12):
            c.drawString(40, 800 - i * 16, f"Software Engineer at Example Company number {i} building services")
            c.drawRightString(555, 800 - i * 16, "2022 - 2024")

    text = extract_text(pdf(draw), "dates.pdf")
    assert "building services 2022 - 2024" in text.splitlines()[0]


def test_words_without_space_characters_are_separated():
    # LaTeX-style PDFs position each word and store no space characters.
    def draw(c):
        c.setFont("Helvetica", 9)
        for i in range(12):
            x = 40
            for word in "Developed REST services using Python and Flask".split():
                c.drawString(x, 800 - i * 14, word)
                x += c.stringWidth(word, "Helvetica", 9) + 2.2

    assert "Developed REST services using Python" in extract_text(pdf(draw), "latex.pdf")


def test_docx_keeps_order_and_reads_header():
    d = Document()
    d.sections[0].header.paragraphs[0].text = "Alex Morgan | alex@example.com"
    d.add_paragraph("Skills")
    table = d.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Python"
    table.cell(0, 1).text = "PostgreSQL"
    d.add_paragraph("Experience")
    d.add_paragraph("Built REST APIs for an internal reporting tool. " * 5)
    buf = io.BytesIO()
    d.save(buf)
    text = extract_text(buf.getvalue(), "tables.docx")
    assert text.startswith("Alex Morgan")
    assert text.index("Skills") < text.index("PostgreSQL") < text.index("Experience")


def test_docx_text_box_extracted_once():
    d = Document()
    p = d.add_paragraph("Main Body Heading")
    # Minimal DrawingML + Fallback text box inside a paragraph (mirrors Word's dual copy).
    txbx_xml = parse_xml(
        '<w:r xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
        'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">'
        '<mc:AlternateContent>'
        '<mc:Choice Requires="wps">'
        '<w:txbxContent><w:p><w:r><w:t>Boxed Summary: Python and SQL engineer.</w:t></w:r></w:p></w:txbxContent>'
        '</mc:Choice>'
        '<mc:Fallback>'
        '<w:txbxContent><w:p><w:r><w:t>Boxed Summary: Python and SQL engineer.</w:t></w:r></w:p></w:txbxContent>'
        '</mc:Fallback>'
        '</mc:AlternateContent>'
        '</w:r>'
    )
    p._p.append(txbx_xml)
    d.add_paragraph("Built backend services and automated tests for internal data pipelines. " * 4)
    buf = io.BytesIO()
    d.save(buf)
    text = extract_text(buf.getvalue(), "textbox.docx")
    assert "Main Body Heading" in text
    assert text.count("Boxed Summary: Python and SQL engineer.") == 1


def test_columns_are_found_below_a_long_full_width_summary():
    def draw(c):
        c.setFont("Helvetica", 9)
        for i in range(20):
            c.drawString(30, 810 - i * 13, "Summary of an experienced engineer building data products " * 2)
        for i in range(30):
            c.drawString(30, 520 - i * 13, f"Left {i} built reporting tools for the sales team")
            c.drawString(310, 520 - i * 13, f"Right {i} made dashboards for the support team")

    text = extract_text(pdf(draw), "long_summary.pdf")
    assert not any("built" in line and "made" in line for line in text.splitlines())


def test_two_columns_with_side_by_side_headings():
    def draw(c):
        c.setFont("Helvetica-Bold", 11)
        c.drawString(40, 790, "SKILLS")
        c.drawString(240, 790, "EXPERIENCE")
        c.setFont("Helvetica", 9.5)
        for i in range(10):
            c.drawString(40, 765 - i * 15, f"Python skill item {i}")
            c.drawString(240, 765 - i * 15, f"Software Engineer role {i} building APIs")

    text = extract_text(pdf(draw), "headings.pdf")
    assert text.index("SKILLS") < text.index("Python skill item 9") < text.index("EXPERIENCE")


def test_two_columns_with_indented_bullets():
    def draw(c):
        c.setFont("Helvetica", 9.5)
        for i in range(14):
            c.drawString(35, 780 - i * 15, f"Left entry {i} details")
            if i % 4 == 0:
                c.drawString(290, 780 - i * 15, f"Role heading {i} Acme Corp")
            else:
                c.drawString(308, 780 - i * 15, f"- Bullet point {i} built backend services")

    text = extract_text(pdf(draw), "indented.pdf")
    assert not any("details" in line and "Bullet point" in line for line in text.splitlines())


def test_two_columns_with_right_aligned_dates():
    def draw(c):
        c.setFont("Helvetica", 9.5)
        for i in range(12):
            c.drawString(35, 780 - i * 15, f"Left skill {i} Python")
            c.drawString(260, 780 - i * 15, f"Engineer at Corp {i} API work")
            c.drawRightString(560, 780 - i * 15, "2022 - 2024")

    text = extract_text(pdf(draw), "two_col_dates.pdf")
    assert not any("Left skill" in line and "Engineer at Corp" in line for line in text.splitlines())


def test_two_columns_with_narrow_gap():
    def draw(c):
        c.setFont("Helvetica", 9)
        max_w = max(c.stringWidth(f"Left column line {i} Python SQL", "Helvetica", 9) for i in range(12))
        right_x = 40 + max_w + 9
        for i in range(12):
            c.drawString(40, 780 - i * 15, f"Left column line {i} Python SQL")
            c.drawString(right_x, 780 - i * 15, f"Right column work {i} built REST APIs daily")

    text = extract_text(pdf(draw), "narrow_gap.pdf")
    assert not any("Left column" in line and "Right column" in line for line in text.splitlines())


def test_two_columns_starting_halfway_down():
    def draw(c):
        c.setFont("Helvetica", 9)
        for i in range(28):
            c.drawString(30, 810 - i * 14, "Full width overview paragraph describing backend architecture and team work")
        for i in range(14):
            c.drawString(30, 390 - i * 14, f"Left col {i} Python and Docker")
            c.drawString(290, 390 - i * 14, f"Right col {i} built microservices and tests")

    text = extract_text(pdf(draw), "halfway.pdf")
    assert not any("Left col" in line and "Right col" in line for line in text.splitlines())
