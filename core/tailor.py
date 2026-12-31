"""Resume Tailor Phase 4 + Phase 6 (v2):
- JD-grounded rewrite, add (only when backed by user Answer has_it=True), reorder, and remove suggestions.
- Gap questions for JD requirements not found in the resume.
- Every edit is validated (valid target_id, non-empty, no duplicate targets, no no-ops,
  exact ID set for reorder, Answer gate for add) and checked via core.verify.verify_edit
  against the allowed source ONLY (never the JD).
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from core.llm import generate
from core.tailor_schemas import Answer, CheckedEdit, Edit, EditOp, ResumeDoc
from core.verify import verify_edit

MAX_JD_CHARS = 20_000
MIN_JD_CHARS = 20
MAX_EDITS = 15
MAX_GAPS = 8
MAX_ANSWERS = 20

SYSTEM_PROMPT = """You are a truthful resume editor.
Your job is to propose targeted edits to an existing structured resume so it better matches a job description (JD).

STRICT TRUTHFULNESS RULES:
1. Only use existing IDs provided in the prompt. Never invent IDs.
2. NEVER invent numbers, percentages, metrics, tools, technologies, frameworks, employers, titles, or dates.
3. For "op": "rewrite" — target a line ID. Only mention tools/skills already in that line or its entry heading (for summary, anywhere in the resume) OR in a cited user answer with has_it=true.
4. For "op": "add" — ONLY propose an "add" edit when the user has answered a gap question with has_it=true! Set target_id to the entry ID where the new bullet belongs, set answer_ids to the cited answer ID(s), and base new_text strictly on the user's answer detail.
5. For "op": "reorder" — optional! Target an entry ID and set "order" to a permutation of EXACTLY that entry's line IDs (most JD-relevant bullets first).
6. For "op": "remove" — optional! Target a line ID that is low-relevance or redundant for a tighter 1-page resume.
7. If the JD asks for a quantified result and the source has no number, you may write [add metric] instead of making up a number.
8. Do NOT exaggerate seniority or ownership (avoid adding "led", "owned", "architected", "managed", "expert", "proven" unless in the source).
9. Never repeat the same target_id twice for the same operation. Never return an unchanged rewrite.
10. Also identify up to 6 concrete JD requirements missing from the resume as `gaps` (each with a short `skill` and a brief yes/no `question` like "Do you have hands-on experience with Docker?"). Skip any skill already answered in USER ANSWERS.
11. Extract up to 20 concrete technical/domain terms from the JD into `jd_terms`.

Return ONLY valid JSON matching the schema:
{
  "jd_terms": ["Python", "FastAPI", "Docker"],
  "gaps": [
    {"skill": "Docker", "question": "Have you used Docker to containerize or deploy any app or project?"}
  ],
  "edits": [
    {
      "op": "rewrite",
      "target_id": "l12",
      "new_text": "Rewritten line text...",
      "order": [],
      "reason": "Short explanation of how this better mirrors the JD wording.",
      "jd_requirement": "Short phrase from the JD this addresses.",
      "answer_ids": []
    }
  ]
}"""


class TailorValidationError(ValueError):
    """Raised when the job description, resume, or answers input is invalid for tailoring."""


class GapQuestion(BaseModel):
    skill: str
    question: str


class _RawEdit(BaseModel):
    op: EditOp | None = "rewrite"
    target_id: str = ""
    new_text: str | None = ""
    order: list[str] | None = Field(default_factory=list)
    reason: str | None = ""
    jd_requirement: str | None = ""
    answer_ids: list[str] | None = Field(default_factory=list)


class _TailorResponse(BaseModel):
    jd_terms: list[str] | None = Field(default_factory=list)
    gaps: list[GapQuestion] | None = Field(default_factory=list)
    edits: list[_RawEdit] | None = Field(default_factory=list)


class TailorResult(BaseModel):
    edits: list[CheckedEdit] = Field(default_factory=list)
    gaps: list[GapQuestion] = Field(default_factory=list)
    jd_terms: list[str] = Field(default_factory=list)


def _collect_targets(doc: ResumeDoc) -> tuple[dict[str, str], dict[str, list[str]], list[dict[str, str]]]:
    """Return (line_id -> original_text, entry_id -> list[line_id], prompt items)."""
    line_map: dict[str, str] = {}
    entry_lines: dict[str, list[str]] = {}
    items: list[dict[str, str]] = []
    for sec in doc.sections:
        if sec.hidden or sec.kind == "skills":
            continue
        for ent in sec.entries:
            lids: list[str] = []
            for ln in ent.lines:
                txt = (ln.text or "").strip()
                if not txt:
                    continue
                line_map[ln.id] = txt
                lids.append(ln.id)
                items.append(
                    {
                        "id": ln.id,
                        "entry_id": ent.id,
                        "section": sec.title,
                        "kind": sec.kind,
                        "heading": ent.heading or "",
                        "text": txt,
                    }
                )
            if lids:
                entry_lines[ent.id] = lids
    return line_map, entry_lines, items


def _build_user_prompt(items: list[dict[str, str]], jd: str, answers: list[Answer]) -> str:
    lines = ["EDITABLE RESUME LINES (use exact target_id / entry_id):"]
    for item in items:
        ctx = f"{item['section']}"
        if item["heading"]:
            ctx += f" — {item['heading']}"
        lines.append(f"- [{item['id']}] (entry: {item['entry_id']}, {ctx}): {item['text']}")
    if answers:
        lines.append("")
        lines.append("USER ANSWERS TO GAP QUESTIONS:")
        for a in answers:
            status = "YES" if a.has_it else "NO"
            detail = f" — {a.detail.strip()}" if a.detail and a.detail.strip() else ""
            lines.append(f"- [{a.id}] {a.skill}: {status}{detail}")
    lines.append("")
    lines.append("JOB DESCRIPTION:")
    lines.append(jd.strip())
    return "\n".join(lines)


def _filter_jd_terms(jd_terms: list[str] | None, jd: str) -> list[str]:
    """Keep only non-empty JD terms that actually appear in the JD text."""
    jd_low = (jd or "").lower()
    seen: set[str] = set()
    out: list[str] = []
    for t in jd_terms or []:
        clean = (t or "").strip()
        key = clean.lower()
        if not clean or key in seen:
            continue
        if jd_low and key not in jd_low:
            continue
        seen.add(key)
        out.append(clean)
    return out[:20]


def _filter_gaps(gaps: list[GapQuestion], answers: list[Answer]) -> list[GapQuestion]:
    answered_skills = {a.skill.strip().lower() for a in answers if a.skill.strip()}
    seen: set[str] = set()
    out: list[GapQuestion] = []
    for g in gaps:
        skill = (g.skill or "").strip()
        question = (g.question or "").strip()
        key = skill.lower()
        if not skill or not question or key in answered_skills or key in seen:
            continue
        seen.add(key)
        out.append(GapQuestion(skill=skill, question=question))
        if len(out) >= MAX_GAPS:
            break
    return out


def validate_and_verify_edits(
    doc: ResumeDoc,
    raw_edits: list[_RawEdit],
    jd_terms: list[str] | None = None,
    answers: list[Answer] | None = None,
) -> list[CheckedEdit]:
    """Validate rewrite/add/reorder/remove edits and verify each against its allowed source."""
    line_map, entry_lines, _ = _collect_targets(doc)
    ans_list = answers or []
    yes_ans_ids = {a.id for a in ans_list if a.has_it}
    seen_target_ops: set[tuple[str, str]] = set()
    clean_terms = [t.strip() for t in (jd_terms or []) if t and t.strip()]
    checked: list[CheckedEdit] = []

    for idx, raw in enumerate(raw_edits, start=1):
        op: Literal["rewrite", "add", "remove", "reorder"] = raw.op or "rewrite"
        tid = (raw.target_id or "").strip()
        if not tid or (op, tid) in seen_target_ops:
            continue

        new_text = (raw.new_text or "").strip()
        cited = [aid.strip() for aid in (raw.answer_ids or []) if aid and aid.strip() in yes_ans_ids]

        if op == "rewrite":
            if tid not in line_map:
                continue
            if not new_text or new_text == line_map[tid].strip():
                continue
            edit = Edit(
                id=f"ed-{idx}",
                op="rewrite",
                target_id=tid,
                new_text=new_text,
                reason=(raw.reason or "").strip(),
                jd_requirement=(raw.jd_requirement or "").strip(),
                answer_ids=cited,
            )
        elif op == "add":
            # Hard truthfulness gate: add edits are ONLY allowed when backed by a YES user answer.
            if tid not in entry_lines or not new_text or not cited:
                continue
            edit = Edit(
                id=f"ed-{idx}",
                op="add",
                target_id=tid,
                new_text=new_text,
                reason=(raw.reason or "").strip(),
                jd_requirement=(raw.jd_requirement or "").strip(),
                answer_ids=cited,
            )
        elif op == "remove":
            if tid not in line_map:
                continue
            edit = Edit(
                id=f"ed-{idx}",
                op="remove",
                target_id=tid,
                reason=(raw.reason or "").strip(),
                jd_requirement=(raw.jd_requirement or "").strip(),
            )
        elif op == "reorder":
            if tid not in entry_lines:
                continue
            current_order = entry_lines[tid]
            proposed = [x.strip() for x in (raw.order or []) if x and x.strip()]
            # Must be an exact permutation of the entry's line IDs and actually change the order.
            if len(proposed) != len(current_order) or set(proposed) != set(current_order) or proposed == current_order:
                continue
            edit = Edit(
                id=f"ed-{idx}",
                op="reorder",
                target_id=tid,
                order=proposed,
                reason=(raw.reason or "").strip(),
                jd_requirement=(raw.jd_requirement or "").strip(),
            )
        else:
            continue

        seen_target_ops.add((op, tid))
        checked.append(verify_edit(doc, edit, answers=ans_list, jd_terms=clean_terms))
        if len(checked) >= MAX_EDITS:
            break

    return checked


def tailor_resume(doc: ResumeDoc, jd: str, answers: list[Answer] | None = None) -> TailorResult:
    """Generate and verify rewrite/add/reorder/remove suggestions plus gap questions."""
    clean_jd = (jd or "").strip()
    if len(clean_jd) < MIN_JD_CHARS:
        raise TailorValidationError("Please paste a job description (at least 20 characters).")
    if len(clean_jd) > MAX_JD_CHARS:
        raise TailorValidationError(f"Job description is too long (limit is {MAX_JD_CHARS:,} characters).")

    clean_answers = list(answers or [])
    if len(clean_answers) > MAX_ANSWERS:
        raise TailorValidationError(f"Too many answers (limit is {MAX_ANSWERS}).")

    _, _, items = _collect_targets(doc)
    if not items:
        raise TailorValidationError("No visible summary or bullet lines found to tailor. Check hidden sections in Content.")

    user_prompt = _build_user_prompt(items, clean_jd, clean_answers)
    response: _TailorResponse = generate(_TailorResponse, SYSTEM_PROMPT, user_prompt)
    clean_terms = _filter_jd_terms(response.jd_terms or [], clean_jd)
    gaps = _filter_gaps(response.gaps or [], clean_answers)
    edits = validate_and_verify_edits(doc, response.edits or [], jd_terms=clean_terms, answers=clean_answers)
    return TailorResult(edits=edits, gaps=gaps, jd_terms=clean_terms)
