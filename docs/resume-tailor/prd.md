# Resume Tailor: Product Requirements (PRD)

Status: Implemented (v1–v3) · Project: AI Career Copilot · Date: 31 Dec 2026
Related: [trd.md](trd.md) · [architecture.md](architecture.md) · [implementation-plan.md](implementation-plan.md) · [ui-spec.md](ui-spec.md)

> **As-shipped note:** The implemented Resume Tailor ships **9 templates** (`Ledger`, `Classic`, `Executive`, `Minimal`, `Bold Tech`, `Slate`, `Tight`, `Margin`, `Split`), **PDF-only export** via isolated browser print (`9pt` minimum floor, multi-page overflow fallback, page-2 margins on full-bleed templates — no DOCX export; DOCX remains supported for uploading/parsing), plus v2 (keyword coverage, gap questions with `add` edits, reorder/remove) and v3 (browser-only `localStorage` saved versions, "Tailor for this job" handoff, on-demand before/after score).

## 1. Problem
The app tells a user how well their resume fits a job and suggests a few bullet rewrites. The user still has to copy those into their own document by hand. There is no way to edit the resume, adjust its layout, track what changed or download a tailored copy.

## 2. Goal
Turn one resume and one job description (JD) into a tailored, cleanly formatted, downloadable resume in which the user has approved every change.

## 3. Users
Job seekers who apply to several roles and want a targeted resume for each, including students and early-career applicants with little time to rewrite.

## 4. Principles
1. **Nothing invented.** A new fact enters the resume only if the user states it.
2. **The user decides.** No change is applied without approval.
3. **Checked, not trusted.** Code verifies model output before the user sees it.
4. **Privacy as today.** No accounts, no database, nothing saved to disk on the server.
5. **Content separate from design.** Switching templates or adjusting spacing never modifies resume text.

## 5. User flow
1. Upload a resume (no prior JD analysis required).
2. Review and correct the structured resume in the split-pane editor (Content tab + live page preview).
3. Adjust template and design settings as desired (Design tab — `Classic`, `Modern`, `Compact`).
4. Paste a JD and review suggested changes (Suggestions tab): accept, edit or reject each one.
5. Answer questions about missing skills (v2).
6. Preview and download DOCX (v1) or PDF (v2).

## 6. Requirements

### v1 (first release)
| ID | Requirement | Done when |
|---|---|---|
| F1 | Split the resume into editable sections | Every non-blank source line is placed in a section or listed as unplaced |
| F2 | Split-pane editor with live preview | Side-by-side at `xl` (1280px+) with `max-w-none` on `/app/tailor` (Content/Suggestions/Design tabs + A4/Letter preview); Edit/Preview switch below `xl`; sections/entries/bullets can be edited, added, renamed, hidden, reordered (drag + buttons), and moved to Unplaced at the bottom (with a jump badge at the top) + undo/redo (50 steps) |
| F3 | Templates and design controls *(moved from v3)* | Three data-driven single-column templates (`Classic`, `Modern`, `Compact`); 3 fonts (Carlito/Calibri, Liberation Sans/Arial, Liberation Serif/Times New Roman — shipped with licences; Indian scripts not covered), size (10–12 pt), line spacing, margins, section spacing, accent presets, date alignment, divider style, paper size, and "Reset to template default" — switching never alters text |
| F4 | Suggest summary and bullet rewrites | Each shows old text, new text, reason and the JD requirement it serves |
| F5 | Verify suggestions | Unsupported numbers, names or stronger claims are flagged and cannot be accepted unchanged without confirmation |
| F6 | Accept, edit, reject, undo | The live preview updates at once |
| F7 | Resolve placeholders | Export is blocked while any `[add …]` remains in the resume; export warns if unplaced lines remain |
| F8 | Export DOCX | Opens in Word and Google Docs with all approved non-hidden content for **all three templates** (`Classic`, `Modern`, `Compact`), checked on 1-page and 2-page samples against the preview |

### v2
| ID | Requirement | Done when |
|---|---|---|
| F9 | Gap questions | A missing skill is added only from the user's own answer; "No" adds nothing |
| F10 | Keyword coverage | Shows which JD terms are present; a repeated term counts once |
| F11 | Reorder and trim | Suggestions to reorder skills and projects or remove lines, each approved separately |
| F12 | Export PDF | Selectable text, single column, embedded Unicode fonts, all three templates checked against preview |

### v3
| ID | Requirement |
|---|---|
| F13 | Several saved versions, one per job (optional `localStorage` / `IndexedDB`, no backend storage) |
| F14 | "Tailor for this job" button on job cards |
| F15 | Before and after match score, run only on request |

## 7. Supported sections (Template V1)
1. Contact Information (`ResumeDoc.name` + `ResumeDoc.contact`)
2. Professional Summary (`summary`)
3. Technical Skills (`skills`)
4. Work Experience (`experience`)
5. Projects (`projects`)
6. Education (`education`)
7. Certifications (`certifications`)
8. Achievements (`achievements`)
- Plus `other` as a fallback so unusual sections from uploaded resumes are preserved.

## 8. Non-goals
- Keeping the original file's visual design.
- Free drag-anywhere canvas, two-column layouts, photos, custom font upload.
- Writing a resume from nothing.
- Applying to jobs automatically.
- Promising that a resume will pass any employer's screening system.
- User accounts or cloud storage.

## 9. Quality targets (proposed, not yet measured)
| Measure | Target |
|---|---|
| Invented facts reaching "verified" status on the test set | 0 for numbers and listed tools |
| Source lines silently lost during structuring | 0 |
| Time from "Tailor" to first suggestions | Under 45 s for a two-page resume |
| Truthful suggestions wrongly flagged | Under 20% |

The app has no analytics, so measure these with a fixed set of fictional resumes and JDs, not live user data.

## 10. Risks
| Risk | Response |
|---|---|
| PDF text comes out in the wrong order | Structure review step (F2); recommend DOCX |
| Preview vs. DOCX/PDF layout drift | Shared `design` settings object, shared font subset, "approximate" page-break labels, test 1- and 2-page exports for all 3 templates |
| Model overstates experience in ways code cannot detect | Side-by-side review and "Is every line true?" confirmation before export |
| Users stuff keywords to raise coverage | Count each term once; show no target percentage |
| Short job-card descriptions give weak suggestions | Warn and ask for the full JD |
| Public API use exhausts the model quota | Rate limiting before release |
| Narrow desktop view (`1024px`) with existing sidebar | Stack into Edit/Preview switch below `xl` (`1280px`) and use `max-w-none` on `/app/tailor` |
| Right tab stops for dates in Google Docs | Fall back to left-aligned dates and report if Google Docs renders them badly |
| Indian scripts in exports/preview | Explicitly noted as not covered by Carlito / Liberation Sans / Liberation Serif |

## 11. Resolved decisions
1. **No prior analysis required:** Tailoring works standalone; the JD is analyzed internally during tailoring.
2. **Session-only for V1/V2:** `sessionStorage` ("Saved in this tab"); persistent browser-only versions deferred to V3.
3. **8 sections in template V1:** Contact, Summary, Technical Skills, Work Experience, Projects, Education, Certifications, Achievements, plus `other`.
4. **Placement:** `/app/tailor` lives inside **Resume analysis** in the workspace navigation with no `needsAnalysis` lock.
5. **Templates moved to V1:** `Classic`, `Modern`, and `Compact` are data-driven and shared by preview and exporters.
