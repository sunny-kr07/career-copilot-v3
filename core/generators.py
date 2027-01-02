import re

from core.llm import get_llm, as_text, invoke_with_retry
from core.schemas import Analysis
from core.verify import (
    COMMON_TECH_TERMS,
    TECH_TOKEN_RE,
    _check_numbers,
    _check_strength,
    _contains_term,
    _term_pattern,
)

COVER_SYSTEM = """You write concise, professional cover letters for job applications.

Truthfulness rules (most important):
- Use ONLY facts stated in the resume. Never invent employers, numbers, tools, achievements
  or responsibilities.
- Never describe the candidate's experience more strongly than the resume does. If the resume
  says "worked with Docker", write "worked with Docker", not "extensive experience with Docker".
- Do not add outcomes or qualities the resume doesn't state (for example "seamless user
  experiences", "robust architecture", "high-traffic", "proven track record", "scalable").
- Do not use "expert", "expertise" or "proficient" unless the resume itself does.
- Do not attribute requirements to the job description that it doesn't state. Only refer to
  requirements that actually appear in it.
- Keep numbers exactly as written in the resume.

Handling skill gaps (positive wording only):
- Never write what the candidate hasn't done or lacks. Never use "not", "no experience",
  "haven't", "lack" or "limited" in connection with any skill.
- For one important missing skill, write at most one positive sentence that builds on adjacent
  experience from the resume, for example: "I'm keen to build on my experience with
  [adjacent skill from the resume] by growing into [missing skill]."
- Never claim any experience with the missing skill.

Format:
- Plain text, no markdown. Start with "Dear Hiring Manager," and end with "Sincerely," followed
  by the candidate's name. Do not put a name or address block at the top.
- Three or four short paragraphs, 150 to 300 words. If the resume doesn't support that length
  honestly, write a shorter letter. Never pad with unsupported claims.
- Take the candidate's name from the resume; if it isn't there, use [Your Name].
- Take the company and role from the job description; if the company isn't named, use [Company].
- Open with a specific hook tied to the role. Don't start with "I am writing to express my interest".
- Lead with the strongest matched skills and concrete achievements from the resume.
- Close with a specific, confident call to action.
- Return only the letter text."""

# Wording that points at a gap. Matched against the lowercase letter.
FORBIDDEN_PATTERNS = [
    r"\bnot (yet )?(worked|used|had|done)\b",
    r"\bno (direct |hands-on |formal |prior )?experience\b",
    r"\bhaven't\b",
    r"\bhave not\b",
    r"\black(s|ed|ing)?\b",
    r"\blimited (experience|exposure)\b",
    r"\bunfamiliar\b",
    r"\bnew to\b",
]


_GROWING_INTO_RE = re.compile(
    r"\bgrowing into\s+([A-Za-z0-9+#./-]+(?:\s+[A-Za-z0-9+#./-]+)?)",
    re.I,
)


def find_violations(letter: str) -> list[str]:
    low = letter.lower()
    found = []
    for pattern in FORBIDDEN_PATTERNS:
        match = re.search(pattern, low)
        if match:
            found.append(match.group(0))
    return found


def find_unsupported_claims(
    letter: str,
    resume: str,
    company: str = "",
    role: str = "",
    jd_terms: list[str] | None = None,
) -> list[dict]:
    """Check a cover letter for numbers, listed tech/JD terms, and strength words absent from resume.

    Does NOT run the capitalised-word heuristic. Masks company/role names and exempts ONLY
    the skill immediately following "growing into" (numbers and other claims are still checked).
    """
    if not letter or not resume:
        return []

    masked = letter
    for phrase in (company, role):
        p = (phrase or "").strip()
        if p:
            masked = _term_pattern(p).sub(" ", masked)

    # Identify skill phrase exempted after the first "growing into ..."
    exempt_terms: set[str] = set()
    m_grow = _GROWING_INTO_RE.search(masked)
    if m_grow:
        raw_skill = m_grow.group(1).lstrip(",;:!?()[]\"'").rstrip(".,;:!?()[]\"'")
        low_skill = raw_skill.lower()
        # Check which listed/JD term matches at the start of the "growing into" phrase
        for candidate in list(jd_terms or []) + list(COMMON_TECH_TERMS):
            c = (candidate or "").strip()
            if c and (low_skill == c.lower() or low_skill.startswith(c.lower() + " ")):
                exempt_terms.add(c.lower())
        for tm in TECH_TOKEN_RE.finditer(raw_skill):
            if tm.start() == 0:
                exempt_terms.add(tm.group(0).lower())
        if not exempt_terms and raw_skill:
            exempt_terms.add(low_skill.split()[0])

    flags = []
    seen: set[tuple[str, str]] = set()

    def add(code: str, value: str) -> None:
        key = (code, value.strip().lower())
        if not value.strip() or key in seen:
            return
        seen.add(key)
        flags.append({"code": code, "value": value.strip()})

    for f in _check_numbers(masked, resume):
        add(f.code, f.value)

    # Tech tokens with punctuation (C++, C#, .NET, CI/CD, ...)
    for tm in TECH_TOKEN_RE.finditer(masked):
        tok = tm.group(0)
        if tok.lower() in exempt_terms:
            continue
        if not _contains_term(resume, tok):
            add("term", tok)

    # Common tech terms (case-insensitive)
    for term in COMMON_TECH_TERMS:
        if term.lower() in exempt_terms:
            continue
        if _contains_term(masked, term) and not _contains_term(resume, term):
            add("term", term)

    # Explicit JD / missing-skill terms
    for term in jd_terms or []:
        t = (term or "").strip()
        if not t or t.lower() in exempt_terms:
            continue
        if _contains_term(masked, t) and not _contains_term(resume, t):
            add("term", t)

    for f in _check_strength(masked, resume):
        add(f.code, f.value)

    return flags


def cover_letter(resume: str, jd: str, analysis: Analysis,
                 tone: str = "confident", max_attempts: int = 3) -> str:
    matched = ", ".join(s.skill for s in analysis.matched_skills) or "none identified"
    gaps = ", ".join(
        s.skill for s in analysis.missing_skills if s.importance == "required"
    ) or "none"

    prompt = (
        f"Tone: {tone}\n"
        f"Matched skills (emphasize these): {matched}\n"
        f"Required skills missing from the resume (never claim these, never mention "
        f"them negatively): {gaps}\n\n"
        f"<resume>\n{resume}\n</resume>\n\n"
        f"<job_description>\n{jd}\n</job_description>"
    )

    llm = get_llm(0.5, timeout=120)
    messages = [("system", COVER_SYSTEM), ("human", prompt)]
    letter = ""
    for _ in range(max_attempts):
        letter = as_text(invoke_with_retry(llm, messages)).strip()
        bad = find_violations(letter)
        if not bad:
            return letter
        messages = messages + [
            ("ai", letter),
            ("human", f"Rewrite the letter. It contains forbidden wording: {', '.join(bad)}. "
                      "Remove every mention of what the candidate hasn't done or lacks. "
                      "For a missing skill, use only a positive sentence about building on "
                      "adjacent experience. Keep everything else. Return only the letter."),
        ]
    return letter  # best effort after retries; the caller can still run find_violations