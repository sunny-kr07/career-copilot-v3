# Architecture

```
Browser (React, web/)  ──/api──▶  FastAPI (api/server.py)  ──▶  core/  ──▶  Gemini API
                                                              └─▶  job boards (jobspy, Adzuna, remote feeds)
```

## Layers
- **`web/`** React single-page app. Marketing site at `/`, workspace at `/app`. Session state (resume text,
  analysis, tailored resume, letter, chat, job results) lives in memory + `sessionStorage` in `src/lib/store.js`
  and clears when the tab closes. Nothing is stored on the backend.
- **`api/server.py` + `api/tailor_routes.py`** Thin HTTP adapters: validate input, enforce rate limits on AI
  tailor endpoints, call `core/`, turn errors into friendly JSON and redact secrets via `api/common.py`.
  Interactive docs at `/api/docs` while running.
- **`core/`** All logic, with no web dependencies:
  `parsing` (PDF/DOCX to text) · `structure` + `tailor` + `verify` + `tailor_schemas` + `resume_export`
  (Resume Tailor indexing, JD rewrites, truthfulness verification, DOCX builder) · `analyzer` + `schemas`
  (structured, weighted scoring) · `generators` (cover letter and claim check) · `coach` (streamed Q&A) ·
  `jobs` + `matcher` + `roles` (search, filter, rank) · `export` (PDF report) · `llm` (model client with retries) ·
  `config` (environment).
- **`app/`** The original Streamlit UI, kept working against the same `core/`.

## API endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Server status, whether a key is configured (never the key itself) |
| POST | `/api/parse` | Extract text from an uploaded PDF/DOCX |
| POST | `/api/analyze` | Resume vs. job description analysis |
| POST | `/api/resume/structure` | Structure resume text into editable indexed sections (rate-limited) |
| POST | `/api/tailor` | Generate verified rewrite-only resume suggestions (rate-limited) |
| POST | `/api/resume/export` | Build a tailored DOCX export |
| POST | `/api/letter`, `/api/letter/check` | Generate and verify a cover letter |
| POST | `/api/coach`, `/api/coach/suggestions` | Streamed coaching chat and starter questions |
| POST | `/api/roles` | Suggest roles from a resume |
| POST | `/api/jobs` | Search and rank jobs |
| POST | `/api/report` | Build the PDF report |

## Workspace routes
`/app` home · Resume analysis: `/app/analyze`, `/app/tailor`, `/app/letter`, `/app/coach`, `/app/report` · Job finder: `/app/jobs`
