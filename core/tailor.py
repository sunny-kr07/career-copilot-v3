"""Resume Tailor Phase 4: JD-grounded rewrite suggestions with pure truthfulness verification.

Generates REWRITE-ONLY suggestions for existing visible lines in a ResumeDoc.
Every suggestion is validated (valid target_id, non-empty, no duplicate targets, no no-ops)
and checked via core.verify.verify_edit against the allowed source ONLY (never the JD).
"""
from __future__ import annotations

from pydantic import BaseModel, Field

from core.llm import generate
from core.tailor_schemas import CheckedEdit, Edit, ResumeDoc
from core.verify import verify_edit

MAX_JD_CHARS = 20_000
MIN_JD_CHARS = 20
MAX_EDITS = 15

SYSTEM_PROMPT = """You are a truthful resume editor.
Your job is to propose targeted REWRITES of existing resume lines to better match a job description (JD).

STRICT TRUTHFULNESS RULES:
1. Only output rewrites ("op": "rewrite") for existing target_id values provided in the prompt. Never invent IDs.
2. NEVER invent numbers, percentages, metrics, tools, technologies, frameworks, employers, titles, or dates.
3. Only mention a tool/skill inside a rewritten line if it is ALREADY present in that exact line or its entry heading (for summary rewrites, anywhere in the resume).
4. If the JD asks for a quantified result and the line has no number, you may write a bracketed placeholder like [add metric] instead of making up a number.
5. Do NOT exaggerate seniority or ownership (avoid adding words like "led", "owned", "architected", "managed", "expert", "proven" unless already in the source).
6. Keep rewrites crisp, natural, ATS-friendly, and close in length to the original line.
7. Prefer at most 12 high-impact edits. Skip lines that already fit well or would require inventing facts.
8. Never repeat the same target_id twice. Never return an unchanged line.

Also extract up to 20 concrete technical/domain terms mentioned in the JD into `jd_terms` (for verification only).

Return ONLY valid JSON matching the schema:
{
  "jd_terms": ["Python", "FastAPI"],
  "edits": [
    {
      "target_id": "l12",
      "new_text": "Rewritten line text...",
      "reason": "Short explanation of how this better mirrors the JD wording.",
      "jd_requirement": "Short phrase from the JD this addresses."
    }
  ]
}"""


class TailorValidationError(ValueError):
    """Raised when the job description or resume input is invalid for tailoring."""


class _RawEdit(BaseModel):
    target_id: str
    new_text: str = ""
    reason: str = ""
    jd_requirement: str = ""


class _TailorResponse(BaseModel):
    jd_terms: list[str] = Field(default_factory=list)
    edits: list[_RawEdit] = Field(default_factory=list)


class TailorResult(BaseModel):
    edits: list[CheckedEdit] = Field(default_factory=list)
    jd_terms: list[str] = Field(default_factory=list)


def _collect_editable_lines(doc: ResumeDoc) -> tuple[dict[str, str], list[dict[str, str]]]:
    """Return (id -> original_text map, structured items for the prompt)."""
    id_map: dict[str, str] = {}
    items: list[dict[str, str]] = []
    for sec in doc.sections:
        if sec.hidden:
            continue
        # Skills are tag lists managed directly in the editor, not prose rewrites.
        if sec.kind == "skills":
            continue
        for ent in sec.entries:
            for ln in ent.lines:
                txt = (ln.text or "").strip()
                if not txt:
                    continue
                id_map[ln.id] = txt
                items.append(
                    {
                        "id": ln.id,
                        "section": sec.title,
                        "kind": sec.kind,
                        "heading": ent.heading or "",
                        "text": txt,
                    }
                )
    return id_map, items


def _build_user_prompt(items: list[dict[str, str]], jd: str) -> str:
    lines = ["EDITABLE RESUME LINES (use exact target_id):"]
    for item in items:
        ctx = f"{item['section']}"
        if item["heading"]:
            ctx += f" — {item['heading']}"
        lines.append(f"- [{item['id']}] ({ctx}): {item['text']}")
    lines.append("")
    lines.append("JOB DESCRIPTION:")
    lines.append(jd.strip())
    return "\n".join(lines)


def validate_and_verify_edits(
    doc: ResumeDoc,
    raw_edits: list[_RawEdit],
    jd_terms: list[str] | None = None,
) -> list[CheckedEdit]:
    """Filter invalid/duplicate/no-op edits and verify each kept edit against its allowed source."""
    id_map, _ = _collect_editable_lines(doc)
    seen_targets: set[str] = set()
    clean_terms = [t.strip() for t in (jd_terms or []) if t and t.strip()]
    checked: list[CheckedEdit] = []

    for idx, raw in enumerate(raw_edits, start=1):
        tid = (raw.target_id or "").strip()
        new_text = (raw.new_text or "").strip()
        if not tid or tid not in id_map or tid in seen_targets:
            continue
        if not new_text or new_text == id_map[tid].strip():
            continue

        seen_targets.add(tid)
        edit = Edit(
            id=f"ed-{idx}",
            op="rewrite",
            target_id=tid,
            new_text=new_text,
            reason=(raw.reason or "").strip(),
            jd_requirement=(raw.jd_requirement or "").strip(),
        )
        checked.append(verify_edit(doc, edit, answers=None, jd_terms=clean_terms))
        if len(checked) >= MAX_EDITS:
            break

    return checked


def tailor_resume(doc: ResumeDoc, jd: str) -> TailorResult:
    """Generate and verify rewrite-only suggestions for doc tailored to jd."""
    clean_jd = (jd or "").strip()
    if len(clean_jd) < MIN_JD_CHARS:
        raise TailorValidationError("Please paste a job description (at least 20 characters).")
    if len(clean_jd) > MAX_JD_CHARS:
        raise TailorValidationError(f"Job description is too long (limit is {MAX_JD_CHARS:,} characters).")

    _, items = _collect_editable_lines(doc)
    if not items:
        raise TailorValidationError("No visible summary or bullet lines found to tailor. Check hidden sections in Content.")

    user_prompt = _build_user_prompt(items, clean_jd)
    response: _TailorResponse = generate(_TailorResponse, SYSTEM_PROMPT, user_prompt)
    clean_terms = [t.strip() for t in response.jd_terms if t and t.strip()]
    edits = validate_and_verify_edits(doc, response.edits, jd_terms=clean_terms)
    return TailorResult(edits=edits, jd_terms=clean_terms)
