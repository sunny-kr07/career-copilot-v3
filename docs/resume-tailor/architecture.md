# Resume Tailor: Architecture

Status: Draft (updated with ui-spec.md) · Date: 31 Dec 2026
Related: [prd.md](prd.md) · [trd.md](trd.md) · [implementation-plan.md](implementation-plan.md) · [ui-spec.md](ui-spec.md)

## 1. Where it fits

```mermaid
flowchart LR
  subgraph Browser["React app (web/)"]
    UI["/app/tailor split-pane page"]
    Tabs["Content · Suggestions · Design"]
    Prev["ResumePreview (data-driven)"]
    Store["Session store: tailor slice (doc, design, history)"]
    UI --> Tabs
    UI --> Prev
    Tabs <--> Store
    Prev <--> Store
  end
  subgraph API["FastAPI (api/)"]
    R["tailor_routes.py"]
  end
  subgraph Core["core/ (no web code)"]
    S["structure.py"]
    T["tailor.py"]
    V["verify.py"]
    L["llm.py"]
  end
  G["Gemini API"]
  UI -->|JSON| R
  R --> S --> L
  R --> T --> L
  T --> V
  L --> G
```

## 2. Main flow

```mermaid
sequenceDiagram
  actor U as User
  participant W as Web
  participant A as API
  participant M as Model
  U->>W: Resume text
  W->>A: POST /api/resume/structure
  A->>M: Group numbered lines (indices only)
  M-->>A: Index plan
  A-->>W: doc and unplaced lines
  U->>W: Edit content, reorder, hide, pick template/design
  U->>W: Paste JD
  W->>A: POST /api/tailor
  A->>M: Suggest edits by line ID
  M-->>A: Edits, gaps, JD terms
  A->>A: Validate and verify
  A-->>W: Checked edits
  U->>W: Accept, edit, reject (Suggestions tab)
  opt Gap answers (v2)
    U->>W: Answer questions
    W->>A: POST /api/tailor with answers
    A-->>W: New checked edits
  end
  W->>W: Print-to-PDF via hidden iframe (printResume.js)
```

A second tailoring call must not discard earlier decisions. The browser keeps decided edits and adds only new ones.

## 3. File layout

```
core/
  tailor_schemas.py   data types (ResumeDoc, Section.hidden, DesignSettings, edits)
  structure.py        indexed text -> ResumeDoc + unplaced
  tailor.py           suggest and validate edits
  verify.py           truthfulness checks (pure)
api/
  common.py           shared redact(), limit(), fail(), check_rate_limit()
  tailor_routes.py    APIRouter, included from server.py
web/src/
  pages/workspace/Tailor.jsx
  components/tailor/
    StructureEditor.jsx   Content tab (collapsible, Reorder, hide, unplaced at bottom)
    DesignPanel.jsx       Design tab (template thumbnails + style controls)
    ResumePreview.jsx     plain white A4/Letter renderer (click-to-focus, zoom, approx breaks)
    SuggestionsPanel.jsx  Suggestions tab (Phase 4)
    GapQuestions.jsx      v2
    Coverage.jsx          v2
  lib/
    tailor.js             templates preset data, applyEdits, clearDecisionsForChangedLines
    printResume.js        isolated hidden-iframe browser print-to-PDF
    store.js              tailor slice with doc, unplaced, design, history (50 steps)
tests/
  test_structure.py  test_verify.py  test_tailor.py  test_rate_limit.py
```

A separate router keeps `server.py` from growing further. Shared helpers live in `api/common.py`.

## 4. Decisions

| Decision | Why | Cost |
|---|---|---|
| Templates as data, one renderer | Switching template never touches text; preview and exporters share one settings object (Carlito/Calibri, Liberation Sans/Arial, Liberation Serif/Times New Roman) | Less radical layout difference than custom layouts; Indian scripts not covered |
| Side-by-side at `xl` (1280px+) only | Avoids cramped editor + preview next to the 256px sidebar at 1024px | Users at 1024–1279px use the Edit/Preview switch |
| Model returns line indices on structure | Zero silent wording change or delimiter-split loss | Slight post-processing logic |
| Model returns edits, not a new resume | Every change is visible, reviewable and checkable | Needs a structuring step |
| Verification in plain code | Fast, free and testable | Misses subtle exaggeration |
| `motion` `Reorder` for drag-and-drop | Already installed, no new dependency | Needs explicit up/down buttons for keyboard/touch |
| Server stays stateless | Matches the current privacy promise | Work is lost when the tab closes ("Saved in this tab") |
| Edits applied in the browser | Instant preview and undo (50-step history) | Export must validate the submitted `doc` and `design` |
| Own single-column export template | Reliable Word/Google Docs/PDF output | Original design is not kept |

## 5. Failure handling

| Failure | Behaviour |
|---|---|
| Structuring fails | Offer retry; keep the uploaded text |
| Tailoring fails or returns nothing valid | Keep the structured resume and design; say no safe suggestions were produced |
| Model rate limit | Existing friendly message |
| Resume or JD changes | Mark suggestions stale without wiping user edits or design |
| Export fails | Keep all decisions and design; offer retry |

## 6. Later
Saved versions (F13) would add optional browser storage (`localStorage` / `IndexedDB`) in v3. Accounts and a database are a separate project.
