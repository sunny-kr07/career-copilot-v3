# Resume Tailor: Implementation Plan

Status: Draft (updated with ui-spec.md) · Date: 31 Dec 2026
Related: [prd.md](prd.md) · [trd.md](trd.md) · [architecture.md](architecture.md) · [ui-spec.md](ui-spec.md)

One pull request per phase. Size is relative: S, M, L.

## Phase 0: Prepare (S) — *Done*
- [x] Move `_generate` to `core/llm.py` as `generate`; update `analyzer`, `matcher`, `roles`
- [x] Add `api/common.py` for `fail()`, `limit()`, `redact()`
- [x] Redact the raw error in `CoachError` responses + test
- [x] Create 5 fictional resumes and 5 JDs in `tests/fixtures/`
- [x] Spike: structure 3 resumes with `gemma-4-26b-a4b-it` (0 invented lines, ~16–19s; led to line-index design)

## Phase 1: Structure (M) · F1 — *Done*
- [x] `core/tailor_schemas.py` (8 sections + `other`), `core/structure.py` (indexed lines, long-line split), `tests/test_structure.py`
- [x] `POST /api/resume/structure` in `api/tailor_routes.py`
- [x] `/app/tailor` route, nav entry inside **Resume analysis**, `tailor` store slice
- [x] Initial `StructureEditor` with unplaced lines

## Phase 2: Editor UI, Preview & Design (L) · F2, F3
*(Moved ahead of suggestion cards per `ui-spec.md`.)*
- [ ] Add `hidden: bool = False` to `Section` and `DesignSettings` to `core/tailor_schemas.py`
- [ ] Add `templates` preset data (`classic`, `modern`, `compact`) in `web/src/lib/tailor.js`
- [ ] Extend `tailor` store slice with `design` and undo/redo `history` (cap 50 steps; `Ctrl/Cmd+Z`, `Shift+Ctrl/Cmd+Z`)
- [ ] Build split-pane `/app/tailor` layout:
  - `xl` (`1280px+`): side-by-side with `max-w-none` on `/app/tailor`
  - Below `xl`: single column with **Edit / Preview** switch
  - Top bar: resume name, undo, redo, `"Saved in this tab"`, Download (disabled until export phase)
  - Left panel tabs: **Content**, **Suggestions** (placeholder until Phase 4), **Design**
  - Right panel: plain white A4/Letter `ResumePreview` with zoom and "approximate" page-break markers
- [ ] Upgrade `StructureEditor` (**Content** tab): collapsible sections, `motion` `Reorder` drag-and-drop + up/down buttons, hide/unhide toggle, rename, **Unplaced lines** moved to the **bottom** with a count badge at the top that jumps to it
- [ ] Add a small single-value slider component using native `<input type="range">` + `.range-thumb` (do **not** change `RangeSlider.jsx`)
- [ ] Build `DesignPanel` (**Design** tab): 3 template presets, 3 fonts (Carlito, Liberation Sans, Liberation Serif — with font files and licences; note Indian scripts not covered), size (10–12 pt), line spacing, margins, section spacing, accent presets, date alignment, divider style, paper size, "Reset to template default"
- [ ] Click-to-focus from preview line to editor input
- [ ] Run `npm ci` in `web/`; ask before installing any extra tool for screenshots
- [ ] Verify with desktop and 375px screenshots; reuse existing components and colours; **no new dependencies**

**Exit:** all actions work by keyboard, switching templates loses no content, usable at 375px, no typing lag on a 2-page resume.

## Phase 3: Verification (M) · F5
- [ ] `core/verify.py`
- [ ] Tests first, including every case in TRD section 10

**Exit:** all planted inventions are flagged.

## Phase 4: Suggestions and review (L) · F4, F6, F7
- [ ] `core/tailor.py` with edit validation
- [ ] `POST /api/tailor` (rewrites only)
- [ ] **Suggestions** tab edit cards: accept, edit, reject, undo
- [ ] Live preview reflects `applyEdits(doc, edits, decisions)`, placeholder handling, stale warning

**Exit:** a full review works by mouse and keyboard.

## Phase 5: DOCX export and release v1 (M) · F8
- [ ] `core/resume_export.py` (DOCX) reading `DesignSettings` and skipping hidden sections
- [ ] `POST /api/resume/export` accepting `{doc, design, format}`
- [ ] "Is every line true?" confirmation + warning when unplaced lines remain + placeholder block
- [ ] **Check DOCX exports for all three templates (`Classic`, `Modern`, `Compact`) on 1-page and 2-page samples against the preview** (verify right tab stops in Word & Google Docs; fall back to left-aligned dates and report if Google Docs renders them badly)
- [ ] Rate limiting
- [ ] Update README, `docs/ARCHITECTURE.md`, privacy copy
- [ ] Deploy and test on the live site

**Exit:** v1 release gate below is met.

## Phase 6: v2 (L) · F9 to F12
- [ ] Gap questions and `add` edits
- [ ] Keyword coverage
- [ ] Reorder and remove suggestions
- [ ] PDF export with embedded Unicode fonts for all three templates (checked against preview)

## Phase 7: v3 (L) · F13 to F15
- [ ] Saved versions (`localStorage` / `IndexedDB`, no backend storage)
- [ ] "Tailor for this job" on job cards
- [ ] Before and after score on request

## v1 release gate
- [ ] No planted number or tool is marked verified
- [ ] No source line disappears without being shown
- [ ] Exported DOCX opens in Word and Google Docs for **all three templates** (1-page and 2-page)
- [ ] Unresolved placeholders block export; unplaced lines show a warning
- [ ] No resume text in server logs
- [ ] CI passes: `pytest` and `npm run build`
