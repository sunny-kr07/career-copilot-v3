import io
import re
from collections import Counter

import pdfplumber
from docx import Document
from docx.oxml.ns import qn

MIN_CHARS = 200

# Gap between characters that counts as a space, as a fraction of font size.
# pdfplumber's fixed default (3pt) glues words together in small or tight fonts.
X_RATIO = 0.15
MIN_GUTTER = 8  # points of white space needed between two columns


class ParseError(Exception):
    """Raised when a resume file can't be turned into usable text."""


def _clean(text: str) -> str:
    text = text.replace("\x00", "")
    text = re.sub(r"\(cid:\d+\)", "•", text)  # unmapped glyphs, usually bullet symbols
    text = re.sub(r"[ \t]+", " ", text)        # collapse spaces/tabs
    text = re.sub(r" *\n *", "\n", text)       # trim spaces around line breaks
    text = re.sub(r"\n{3,}", "\n\n", text)     # collapse blank lines
    return text.strip()


# ------------------------------------------------------------------ PDF

def _rows(words: list[dict]) -> list[list[dict]]:
    rows: list[list[dict]] = []
    for w in sorted(words, key=lambda w: (w["top"], w["x0"])):
        if rows and abs(w["top"] - rows[-1][0]["top"]) <= 3:
            rows[-1].append(w)
        else:
            rows.append([w])
    return [sorted(r, key=lambda w: w["x0"]) for r in rows]


def _crosses(row: list[dict], x: float) -> bool:
    """True if this row has text running through the gutter at x."""
    if any(w["x0"] < x < w["x1"] for w in row):
        return True
    left = [w["x1"] for w in row if w["x1"] <= x]
    right = [w["x0"] for w in row if w["x0"] >= x]
    return bool(left and right) and min(right) - max(left) < MIN_GUTTER


def _find_gutter(rows: list[list[dict]], width: float) -> float | None:
    """x position that splits the page into two real columns, or None."""
    if not rows:
        return None
    best = None  # (blocked_rows, -gap_width, center_x)
    for x in range(int(width * 0.2), int(width * 0.8), 3):
        blocked = sum(_crosses(r, x) for r in rows)
        if blocked > len(rows) * 0.75:  # header/summary may span over half the page
            continue
        free = [r for r in rows if not _crosses(r, x)]
        if len(free) < 5:
            continue

        # Only consider rows that genuinely have content on BOTH sides when measuring
        # column alignment and widths (single-side trailing lines are fine).
        left_edges = [max(w["x1"] for w in r if w["x1"] <= x) for r in free if any(w["x1"] <= x for w in r)]
        right_rows = [r for r in free if any(w["x0"] >= x for w in r)]
        left_words = sum(1 for r in free for w in r if w["x1"] <= x)
        right_words = sum(1 for r in free for w in r if w["x0"] >= x)
        free_words = left_words + right_words
        if free_words == 0 or min(left_words, right_words) < free_words * 0.2:
            continue

        right_starts = [round(min(w["x0"] for w in r if w["x0"] >= x) / 3) * 3 for r in right_rows]
        if len(right_starts) < 5:
            continue
        # Allow up to 2 aligned left edges (e.g. heading + indented bullets in the right column).
        top_two = sum(count for _, count in Counter(right_starts).most_common(2))
        if top_two < len(right_starts) * 0.5:
            continue

        # Dates and places aligned to the right are short; a real column has wide lines.
        widths = sorted(
            max(w["x1"] for w in r if w["x0"] >= x) - min(w["x0"] for w in r if w["x0"] >= x)
            for r in right_rows
        )
        if widths[len(widths) * 3 // 4] < width * 0.2:
            continue

        right_edge = min(min(w["x0"] for w in r if w["x0"] >= x) for r in right_rows)
        left_edge = max(left_edges) if left_edges else x
        gap_width = right_edge - left_edge
        if gap_width < MIN_GUTTER:
            continue
        center_x = round((left_edge + right_edge) / 2)

        score = (blocked, -gap_width, center_x)
        if best is None or score < best:
            best = score
    return best[2] if best else None


def _region(page, x0, top, x1, bottom) -> str:
    px0, ptop, px1, pbottom = page.bbox
    cx0, ctop = max(px0, x0), max(ptop, top)
    cx1, cbottom = min(px1, x1), min(pbottom, bottom)
    if cx1 <= cx0 or cbottom <= ctop:
        return ""
    return page.crop((cx0, ctop, cx1, cbottom)).extract_text(x_tolerance_ratio=X_RATIO) or ""


def _page_text(page) -> str:
    page = page.dedupe_chars()  # fake bold draws every character twice
    rows = _rows(page.extract_words(x_tolerance_ratio=X_RATIO))
    gutter = _find_gutter(rows, page.width) if rows else None
    if gutter is None:
        return page.extract_text(x_tolerance_ratio=X_RATIO) or ""

    # Split into horizontal bands: full-width rows (name, headings) and column blocks.
    bands: list[list] = []  # [is_full_width, top, bottom]
    for r in rows:
        full = _crosses(r, gutter)
        top, bottom = min(w["top"] for w in r), max(w["bottom"] for w in r)
        if bands and bands[-1][0] == full:
            bands[-1][2] = max(bands[-1][2], bottom)
        else:
            bands.append([full, top, bottom])

    x0, page_top, x1, page_bottom = page.bbox
    out = []
    for i, (full, top, _) in enumerate(bands):
        start = page_top if i == 0 else top - 0.5
        end = page_bottom if i == len(bands) - 1 else bands[i + 1][1] - 0.5
        if full:
            out.append(_region(page, x0, start, x1, end))
        else:
            out.append(_region(page, x0, start, gutter, end))
            out.append(_region(page, gutter, start, x1, end))
    return "\n".join(t for t in out if t.strip())


def _extract_profile_links(page, page_text: str) -> list[str]:
    """Extract hidden mailto/LinkedIn/GitHub hyperlink URLs not already present in page text."""
    links = getattr(page, "hyperlinks", None) or []
    low_text = (page_text or "").lower()
    found: list[str] = []
    seen: set[str] = set()
    for link in links:
        uri = str(link.get("uri") or "").strip()
        if not uri:
            continue
        low = uri.lower()
        if low.startswith("mailto:"):
            addr = uri[7:].split("?", 1)[0].strip()
            if addr and addr.lower() not in low_text and addr.lower() not in seen:
                seen.add(addr.lower())
                found.append(addr)
        elif "linkedin.com/in/" in low or "github.com/" in low:
            clean = uri.rstrip("/")
            norm = re.sub(r"^https?://(?:www\.)?", "", clean, flags=re.I).lower()
            if norm not in low_text and norm not in seen:
                seen.add(norm)
                found.append(clean)
    return found


def _read_pdf(data: bytes) -> str:
    try:
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            pages = []
            for page in pdf.pages:
                text = _page_text(page)
                extra_links = _extract_profile_links(page, text)
                if extra_links:
                    text = text + "\n" + " | ".join(extra_links)
                pages.append(text)
    except Exception as e:
        raise ParseError(f"Could not read this PDF: {e}") from e
    return "\n".join(pages)


# ------------------------------------------------------------------ DOCX

def _paragraph_text(p) -> str:
    """Text of one w:p, leaving out any text box anchored inside it."""
    parts = []
    for el in p.iter(qn("w:t"), qn("w:tab"), qn("w:br")):
        parent = el.getparent()
        while parent is not p and parent.tag != qn("w:txbxContent"):
            parent = parent.getparent()
        if parent is not p:
            continue
        if el.tag == qn("w:t"):
            parts.append(el.text or "")
        elif el.getparent().tag == qn("w:r"):  # not a tab-stop definition
            parts.append(" " if el.tag == qn("w:tab") else "\n")
    return "".join(parts)


def _blocks(element) -> list[str]:
    """Paragraphs, tables and text boxes in the order they appear."""
    out = []
    for child in element.iterchildren():
        if child.tag == qn("w:p"):
            out.append(_paragraph_text(child))
            for box in child.iter(qn("w:txbxContent")):
                # Word stores each box twice; skip the compatibility copy.
                ancestors = list(box.iterancestors())
                if any(a.tag.endswith("}Fallback") for a in ancestors):
                    continue
                # Avoid emitting nested text boxes twice.
                stop_at = ancestors.index(child) if child in ancestors else len(ancestors)
                if any(a.tag == qn("w:txbxContent") for a in ancestors[:stop_at]):
                    continue
                out += _blocks(box)
        elif child.tag == qn("w:tbl"):
            for row in child.iterchildren(qn("w:tr")):
                cells = [
                    " ".join(t for t in _blocks(c) if t.strip())
                    if any(True for _ in c.iter(qn("w:tbl")))
                    else "\n".join(t for t in _blocks(c) if t.strip())
                    for c in row.iterchildren(qn("w:tc"))
                ]
                out += [c for c in cells if c]
        elif child.tag in (qn("w:sdt"), qn("w:sdtContent"), qn("w:customXml")):
            out += _blocks(child)  # resume templates often wrap text in content controls
    return out


def _read_docx(data: bytes) -> str:
    try:
        doc = Document(io.BytesIO(data))
    except Exception as e:
        raise ParseError(f"Could not read this DOCX: {e}") from e
    header = []
    for section in doc.sections:
        for part in (section.first_page_header, section.header):
            if not part.is_linked_to_previous:
                header += [t for t in _blocks(part._element) if t.strip() and t not in header]
    return "\n".join(header + _blocks(doc.element.body))


def extract_text(file_bytes: bytes, filename: str) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        text = _read_pdf(file_bytes)
    elif name.endswith(".docx"):
        text = _read_docx(file_bytes)
    else:
        raise ParseError("Unsupported file type. Please upload a PDF or DOCX.")

    text = _clean(text)
    if len(text) < MIN_CHARS:
        raise ParseError(
            "Very little text was found. The file may be scanned or image-based. "
            "Try a text-based PDF or a DOCX."
        )
    return text
