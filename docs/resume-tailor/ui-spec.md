# Resume Tailor: Editor UI Spec

Status: Implemented (updated to match shipped UI) · Date: 31 Dec 2026 · Extends [prd.md](prd.md) and [trd.md](trd.md)

> **As-shipped note:** The editor now includes **9 templates** with miniature selection thumbnails (`Ledger`, `Classic`, `Executive`, `Minimal`, `Bold Tech`, `Slate`, `Tight`, `Margin`, `Split`), **8 font options** (Carlito, Liberation Sans, Liberation Serif bundled with licences; Indian scripts not covered), per-section formatting controls tucked into a collapsible **Style** drawer, **PDF-only export** via browser print (`9pt` minimum, multi-page fallback with warning — no DOCX export), **Saved versions** (`localStorage`), live **Keyword coverage**, **Gap questions**, and **Before / after score**.

This moves templates and layout control from v3 (old F15) into the editor design from the start.

## 1. Layout

**Desktop (`xl`, 1280px and up):** `max-w-none` on `/app/tailor`, top bar, editor panel on the left, live page preview on the right.

- Top bar: resume name, undo, redo, save state (`"Saved in this tab"`), "Download".
- Left panel, three tabs:
  - **Content:** jump badge at the top if unplaced lines exist, collapsible section cards, unplaced lines at the **bottom**.
  - **Suggestions:** accept, edit or reject cards (Phase 4).
  - **Design:** template and style controls.
- Right: A4 or Letter page preview with zoom and `"approximate"` page-break markers.

**Below `xl` (< 1280px, including 1024px and 375px mobile):** one column with an **"Edit / Preview"** switch.

## 2. Editing
| Action | Behaviour |
|---|---|
| Edit text | Click a line in the preview to focus it in the editor, and edit inline |
| Reorder | Drag sections, entries and bullets (`motion` `Reorder`); up and down buttons do the same for keyboard and touch |
| Add, delete | Add section, entry or bullet; removing text moves it to Unplaced (no confirm dialog); deleting an unplaced line is explicit with undo |
| Hide | Hide a section without deleting it |
| Rename | Section titles are editable |
| Undo, redo | `Ctrl/Cmd+Z` and `Shift+Ctrl/Cmd+Z` (cap 50 steps) |

## 3. Templates
Start with three, all single column:

| Template | Character |
|---|---|
| Classic | Serif headings, ruled dividers |
| Modern | Sans serif, one accent colour |
| Compact | Tighter spacing for longer histories |

## 4. Adjustable settings
- **Fonts (3):**
  - Browser & PDF: **Carlito**, **Liberation Sans**, **Liberation Serif** (shipped as font files with their licences).
  - DOCX font names: **Calibri** (for Carlito), **Arial** (for Liberation Sans), **Times New Roman** (for Liberation Serif).
  - *Limitation:* Indian scripts (e.g. Devanagari, Tamil, etc.) are not covered by these fonts.
- Text size: 10 to 12 pt
- Line spacing, margins, section spacing (via a new single-value slider reusing `.range-thumb`; do **not** modify `RangeSlider.jsx`)
- Accent colour (presets with readable contrast on white)
- Date alignment (`right` via tab stops in DOCX, fallback to `left`/inline if Google Docs renders badly; `inline`)
- Divider style (`line`, `accent`, `none`)
- Paper size (`a4`, `letter`)
- **"Reset to template default"** button

A template is **data**, not a separate component:

```js
{ id, font, sizePt, lineHeight, marginMm, sectionGapPt, accent, divider, dateAlign, paper }
```

One renderer reads it. Content and design are stored separately, so changing template never changes text.

## 5. Preview and export must match
The browser preview and the DOCX/PDF exporters lay out text differently.

- Preview and exporters read the same settings object.
- Font parity: Carlito ↔ Calibri, Liberation Sans ↔ Arial, Liberation Serif ↔ Times New Roman. PDF embeds the shipped `.ttf` files.
- Label page breaks `"approximate"`. DOCX layout also depends on the program that opens it.
- Right-aligned dates in DOCX use paragraph right tab stops (no tables). If Google Docs renders them badly, fall back to left-aligned dates and notify the owner.
- Test each template by exporting a one-page and a two-page sample and comparing.

## 6. Visual style
- Reuse the current palette and components (`GlassCard`, `Button`, `Tabs`, `Select`, `Switch`, and `.range-thumb` for the new single-value slider).
- Glass effects on the app chrome only. The resume page is plain white with dark text.
- Short transitions, respecting reduced motion.
- Clear empty, loading, error and saved states.

## 7. Technical notes
- Use `Reorder` from the `motion` package already installed. No new drag library.
- Store adds `design` and an edit history (cap 50 steps) to the `tailor` slice.
- Saving is to `sessionStorage`; say **"Saved in this tab"** so users do not think it is permanent.
- Run `npm ci` in `web/` before building. Ask before installing any extra tool for screenshots.

## 8. Done when
- [ ] Every action works by keyboard
- [ ] Switching templates loses no content
- [ ] Usable at 375px width (and clean Edit/Preview switch below `xl`)
- [ ] No typing lag on a two-page resume
- [ ] Exports of all three templates checked against the preview

## 9. Not now
Free drag-anywhere canvas, two-column layouts, photos, custom font upload, Indian script font coverage.
