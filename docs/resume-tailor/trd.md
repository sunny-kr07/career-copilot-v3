# Resume Tailor: Technical Requirements (TRD)

Status: Draft (updated with ui-spec.md) · Date: 31 Dec 2026
Related: [prd.md](prd.md) · [architecture.md](architecture.md) · [implementation-plan.md](implementation-plan.md) · [ui-spec.md](ui-spec.md)

## 1. Stack
No new services and **no new frontend dependencies without asking**. FastAPI, LangChain with the configured Gemini API model, Pydantic, `python-docx`, ReportLab, React 19, Tailwind CSS v4, `motion` (including `Reorder` for drag-and-drop).

## 2. Data model (`core/tailor_schemas.py`)

```python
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

class Line:    id: str; text: str
class Entry:   id: str; heading: str; meta: str; lines: list[Line]
class Section: id: str; kind: SectionKind; title: str; hidden: bool = False; entries: list[Entry]
class ResumeDoc: name: str; contact: list[str]; sections: list[Section]

class DesignSettings:
    id: Literal["classic", "modern", "compact"]
    font: Literal["carlito", "liberation_sans", "liberation_serif"]
    sizePt: float      # 10 to 12 pt
    lineHeight: float  # e.g. 1.15 to 1.5
    marginMm: float    # e.g. 12 to 24 mm
    sectionGapPt: float
    accent: str        # preset hex with readable contrast on white
    divider: Literal["line", "accent", "none"]
    dateAlign: Literal["right", "inline"]
    paper: Literal["a4", "letter"]

class Answer:  id: str; skill: str; has_it: bool; detail: str

class Edit:
    id: str
    op: Literal["rewrite","add","remove","reorder"]
    target_id: str            # line, or parent for add/reorder
    new_text: str = ""
    order: list[str] = []     # reorder only
    reason: str
    jd_requirement: str
    answer_ids: list[str] = []  # required for add

class Flag:    code: Literal["number","term","strength","placeholder"]; value: str
class CheckedEdit(Edit): status: Literal["verified","needs_review"]; flags: list[Flag]
```

Template V1 covers 8 sections:
1. Contact Information (`ResumeDoc.name` + `ResumeDoc.contact`)
2. Professional Summary (`summary`)
3. Technical Skills (`skills`)
4. Work Experience (`experience`)
5. Projects (`projects`)
6. Education (`education`)
7. Certifications (`certifications`)
8. Achievements (`achievements`)

`other` is kept as a fallback so unusual sections from uploaded resumes are preserved.

IDs are assigned by the server, never by the model. Hidden sections (`hidden: true`) stay in `doc` and are skipped by both the preview and exporters.

## 3. API

| Method and path | Request | Response |
|---|---|---|
| `POST /api/resume/structure` | `{resume}` | `{doc, unplaced: [str]}` |
| `POST /api/tailor` | `{doc, jd, answers}` | `{edits: [CheckedEdit], gaps: [{skill, question}], jd_terms: [str]}` |
| `POST /api/resume/export` | `{doc, design, format: "docx"\|"pdf"}` | file |

Rules:
- Plain `def` routes, so blocking work runs in the thread pool.
- Model errors go through `fail()` in `api/common.py`, which redacts secrets.
- Input text is limited to `MAX_INPUT_CHARS` (30,000). Over the limit returns 422 rather than cutting a resume silently.
- Before numbering lines, any line longer than 1,000 characters is split at sentence boundaries (or at a space if there is none), losing no text.
- After splitting, more than 200 non-blank lines returns 422.
- Up to 20 answers.
- Invalid structure or design settings return 422 with a readable message.

## 4. Model calls
- Reuse `generate()` in `core/llm.py`.
- Use `max_attempts=2` for interactive calls.
- Resume, JD and answers are wrapped in tags and declared as data, not instructions.
- The tailor prompt reuses the truthfulness rules in `COVER_SYSTEM` and `BULLETS_SYSTEM`.

### 4.1 Structuring (indexed lines)
Before calling the model, split the resume into non-blank lines (wrapping lines over 1,000 chars at sentence boundaries or spaces with no text loss) and number them `0..N-1`.

The model returns **only integer indices**:
- `name_line: int | null`
- `contact_lines: list[int]`
- `sections`: list of `{kind, title_line: int | null, entries: [{heading_lines: list[int], meta_lines: list[int], lines: list[list[int]]}]}`
  - A bullet is a list of indices (`list[int]`) so wrapped PDF lines can be joined, e.g. `lines: [[12, 13], [14]]`.
  - `meta_lines` is a list and may be empty.
  - `name_line`, `contact_lines`, and `title_line` also reference indices.

Code validation:
- Every index must satisfy `0 <= i < N` and be used **at most once**. Out-of-range or duplicate indices are ignored safely.
- Text in `ResumeDoc` is always built from the original source lines at those indices, never model-rewritten text.
- Every unused non-blank source line is returned in `unplaced`.

### 4.2 Tailoring
The model returns edits against line IDs, never a whole resume. Code drops edits that:
- point to an unknown ID,
- change nothing,
- are `add` without an answer where `has_it` is true,
- reorder with a list that is not exactly the same set of IDs,
- repeat a target already edited.

Each `jd_terms` item must appear in the JD, or it is dropped.

## 5. Verification (`core/verify.py`, pure functions)
The **allowed source** for a rewrite is the target line plus its entry heading and cited answers. For a summary rewrite it is the whole resume plus cited answers. The JD is never an allowed source.

| Check | Flags when the new text has |
|---|---|
| `number` | a number, percentage or duration not in the source |
| `term` | a tool, technology or proper name not in the source (JD terms, capitalised words past the first, and tokens such as `C++`, `.NET`, `CI/CD`) |
| `strength` | a claim word not in the source: led, owned, architected, managed, expert, proficient, extensive, scalable, proven |
| `placeholder` | a `[add …]` marker still to be filled |

Any flag sets `needs_review`. Accepting such an edit unchanged needs an explicit confirmation from the user. Placeholders must be filled or removed.

**Known limit:** these checks cannot detect every exaggeration, for example "helped test" rewritten as "tested". The UI must say "no unsupported numbers or tools found", not "guaranteed true".

Text the user types is theirs and is not checked. Only unfilled placeholders block export.

## 6. Keyword coverage (F10)
Computed in the browser from `jd_terms` and the current preview. Case-insensitive, whole-term matching that handles `+`, `#`, `.` and `/`. Each term counts once. No model call.

## 7. Export (`core/resume_export.py`)
- Preview and exporters read the **same `design` settings object** and skip sections where `hidden == true`.
- **Templates are data:** `classic`, `modern`, `compact` presets share one renderer and one export path.
- **Unplaced lines warning:** Unplaced lines are **not** exported. The UI must warn the user before export if any unplaced lines remain.
- **Shared fonts:**
  - Browser & PDF: **Carlito**, **Liberation Sans**, **Liberation Serif** (font files committed with their licences).
  - DOCX font names: **Calibri** (Carlito), **Arial** (Liberation Sans), **Times New Roman** (Liberation Serif).
  - **Known limitation:** Indian scripts (e.g. Devanagari, Tamil, etc.) are not covered by these fonts.
- **DOCX (v1):** Built-in heading and list styles, single column, no tables or text boxes. Right-aligned dates use **paragraph right tab stops**; if Google Docs renders them badly, fall back to left-aligned dates and report it.
- **PDF (v2):** ReportLab with embedded Carlito / Liberation Sans / Liberation Serif TrueType fonts. Do not reuse `_safe()` from `core/export.py` (it encodes to cp1252).
- **Verification matrix:** Export and compare a **1-page** and **2-page** sample for **all three templates** (`classic`, `modern`, `compact`) against the browser preview.
- Escape all text before it reaches ReportLab markup.
- Filenames go through `safe_filename()`.

## 8. Frontend
- Route `/app/tailor`, lazy loaded in `App.jsx`; navigation entry inside **Resume analysis** in `WorkspaceLayout.jsx` (no `needsAnalysis` lock).
- **Layout:**
  - `xl` (`>=1280px`): `max-w-none` on `/app/tailor`, top bar (resume name, undo, redo, `"Saved in this tab"`, Download), left panel with three tabs (**Content**, **Suggestions**, **Design**), right panel with plain white A4/Letter preview, zoom, and **"approximate"** page-break markers.
  - Below `xl` (`<1280px`, including 1024px and mobile): single column with an **Edit / Preview** switch.
- **Editing & DnD:**
  - Use `Reorder` from `motion` (already installed — no new drag library). Every drag reorder also has up/down buttons for keyboard and touch.
  - Collapsible section cards in **Content**; **Unplaced lines** at the **bottom** of the Content tab with a **count badge at the top** that jumps/scrolls to it.
  - Removing a section, entry, or line moves its text to **Unplaced** (no confirmation dialog). Deleting an unplaced line is explicit and can be undone.
  - Hide a section via toggle (`hidden: true`) without deleting it.
  - Clicking a line in the preview focuses its input in the editor.
  - Undo/redo (`Ctrl/Cmd+Z`, `Shift+Ctrl/Cmd+Z`) capped at **50 steps**.
- **Store:** `tailor` slice in `lib/store.js`: `{doc, unplaced, sourceKey, design, history, edits, decisions, answers, gaps, jdTerms}`. Add it to the nested merge in `load()`.
- `sourceKey = hashInputs(resume.text, jd)`. If it changes, show a stale warning and keep the old work until the user confirms a rerun.
- The preview is derived: `applyEdits(doc, edits, decisions)` rendered with `design`. Never overwrite `doc` with AI edits, so undo is free.
- **Visual style:** Reuse existing palette and components (`GlassCard`, `Button`, `Tabs`, `Select`, `Switch`). Add a small single-value slider component using a native `<input type="range">` and the existing `.range-thumb` style — **do not modify `RangeSlider.jsx`**. Glass effects on app chrome only; resume page is plain white with dark text.
- **Save copy:** Say **"Saved in this tab"** so users know `sessionStorage` is not permanent.
- Accessibility: keyboard accept/reject/reorder, changes not shown by colour alone, reduced motion respected.

## 9. Security and privacy
- No server storage and no resume text in logs.
- Rate limit the three new endpoints, and the existing model-backed ones, per IP before public release.
- Update the privacy copy if anything is stored beyond the tab session.

## 10. Testing
| Level | Cases |
|---|---|
| Unit: verify | new number, new tool, `C++`/`.NET`, stronger verb, answer-backed fact, JD-only term |
| Unit: validation | unknown ID, `add` without answer, bad reorder |
| Unit: structuring | wrapped bullets (`[[12,13],[14]]`), duplicate indices, out-of-range indices, lost line reported in `unplaced`, long line splitting (>1,000 chars), limits |
| Unit: export | all 3 templates (`classic`, `modern`, `compact`) × 1-page & 2-page samples, hidden sections omitted, Unicode name, `<b>` in text, empty section, files reopen |
| API | limits, design validation, error redaction, with a fake model as in `tests/test_coach.py` |
| UI | desktop + 375px screenshots, keyboard-only flows, template switch preserves content, no typing lag on 2-page resume |
| Manual | fictional resumes in one column, two columns, tables; live model |
