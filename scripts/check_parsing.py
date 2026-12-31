"""Print per-page column split and extracted text from a PDF or DOCX resume file.

Usage:
    python3 scripts/check_parsing.py /path/to/resume.pdf
"""
import io
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import pdfplumber  # noqa: E402

from core.parsing import ParseError, X_RATIO, _clean, _find_gutter, _page_text, _read_docx, _rows  # noqa: E402


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: python3 scripts/check_parsing.py <path-to-pdf-or-docx>")
        return 2
    path = Path(sys.argv[1])
    if not path.is_file():
        print(f"Error: file not found: {path}")
        return 1

    data = path.read_bytes()
    name = path.name.lower()

    if name.endswith(".pdf"):
        try:
            with pdfplumber.open(io.BytesIO(data)) as pdf:
                for idx, page in enumerate(pdf.pages, start=1):
                    deduped = page.dedupe_chars()
                    rows = _rows(deduped.extract_words(x_tolerance_ratio=X_RATIO))
                    gutter = _find_gutter(rows, deduped.width) if rows else None
                    split_label = f"x={gutter}" if gutter is not None else "none"
                    text = _clean(_page_text(page))
                    print(f"=== Page {idx} | column split: {split_label} | {len(text)} chars ===")
                    print(text)
                    print()
        except Exception as e:
            print(f"ParseError: Could not read this PDF: {e}")
            return 1
        return 0

    if name.endswith(".docx"):
        try:
            text = _clean(_read_docx(data))
        except ParseError as e:
            print(f"ParseError: {e}")
            return 1
        print(f"=== DOCX | column split: n/a (XML block order) | {len(text)} chars ===")
        print(text)
        return 0

    print("ParseError: Unsupported file type. Please upload a PDF or DOCX.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
