"""Pure truthfulness verification checks for Resume Tailor edits.

Checks new text against an allowed source ONLY (never the job description):
- Bullet/entry rewrite: target line + its entry heading + cited answers (has_it=True)
- Summary rewrite: whole resume text + cited answers (has_it=True)

Known limit: code cannot catch every subtle exaggeration (e.g. "helped test" -> "tested").
The UI should state "no unsupported numbers or tools found", never "guaranteed true".
"""
import re

from core.tailor_schemas import Answer, CheckedEdit, Edit, Flag, ResumeDoc

PLACEHOLDER_RE = re.compile(r"\[add\b[^\]]*\]", re.I)

# Numbers with optional attached/spaced compact unit (ms, %, x, k, m, b, +).
# Following words like "users" or "active" are never treated as units.
NUMBER_RE = re.compile(
    r"(?<![A-Za-z0-9])\d+(?:[.,]\d+)*(?:\s?(?:ms|%|x|k|m|b|\+))?(?![A-Za-z0-9])",
    re.I,
)

# Technical tokens with symbols that simple \b word boundaries miss.
TECH_TOKEN_RE = re.compile(
    r"(?<![A-Za-z0-9])(?:\.NET|C\+\+|C#|F#|CI/CD|Node\.js|Next\.js|Vue\.js|React\.js|ASP\.NET|PL/SQL|T-SQL|gRPC)(?![A-Za-z0-9])",
    re.I,
)

# Common technical terms matched case-insensitively anywhere (including lowercase or sentence-start).
COMMON_TECH_TERMS = (
    "kubernetes", "k8s", "docker", "terraform", "ansible", "jenkins", "github actions",
    "gitlab", "aws", "azure", "gcp", "bigquery", "snowflake", "databricks", "redshift",
    "postgres", "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "opensearch",
    "kafka", "rabbitmq", "airflow", "dbt", "spark", "pyspark", "hadoop", "flink",
    "graphql", "rest", "fastapi", "django", "flask", "spring boot", "express",
    "react", "angular", "vue", "svelte", "nextjs", "tailwind", "typescript", "javascript",
    "python", "java", "golang", "rust", "scala", "kotlin", "swift", "ruby", "php",
    "sql", "nosql", "pandas", "numpy", "pytorch", "tensorflow", "scikit-learn",
    "langchain", "langgraph", "openai", "gemini", "huggingface", "rag", "mlops",
    "tableau", "power bi", "looker", "prometheus", "grafana", "datadog", "linux", "nginx",
)

# Number words, multipliers, and vague scale terms (flagged with code="number" if absent from source).
NUMBER_WORDS_RE = re.compile(
    r"\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|"
    r"fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|"
    r"hundreds?|thousands?|millions?|billions?|dozens?|tens|several|numerous|"
    r"doubled?|tripled?|quadrupled?|halved?|twofold|threefold|fourfold|fivefold|tenfold)\b",
    re.I,
)

# Capitalised words/acronyms past the start of a sentence.
CAP_WORD_RE = re.compile(r"\b[A-Z][A-Za-z0-9+#./-]{1,}\b")

STRENGTH_WORDS = (
    "led",
    "owned",
    "architected",
    "managed",
    "spearheaded",
    "pioneered",
    "championed",
    "orchestrated",
    "mastered",
    "revolutionized",
    "expert",
    "proficient",
    "extensive",
    "scalable",
    "proven",
)

# Common English words that may appear capitalised mid-sentence without being tools/names.
_COMMON_CAPS = {
    "a", "an", "and", "are", "as", "at", "be", "built", "by", "created", "developed",
    "designed", "during", "for", "from", "have", "i", "implemented", "in", "into", "is",
    "maintained", "new", "not", "of", "on", "or", "reduced", "reviewed", "served",
    "the", "this", "to", "using", "with", "worked", "wrote", "jan", "feb", "mar",
    "apr", "may", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
    "january", "february", "march", "april", "june", "july", "august", "september",
    "october", "november", "december", "monday", "tuesday", "wednesday", "thursday",
    "friday", "saturday", "sunday",
}


def _norm_num(raw: str) -> str:
    return re.sub(r"[,\s]+", "", raw.strip().lower())


def _term_pattern(term: str) -> re.Pattern[str]:
    escaped = re.escape(term.strip())
    return re.compile(rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])", re.I)


def _contains_term(text: str, term: str) -> bool:
    if not term or not term.strip():
        return True
    return bool(_term_pattern(term).search(text))


def _resume_full_text(doc: ResumeDoc) -> str:
    parts = [doc.name] + list(doc.contact)
    for sec in doc.sections:
        parts.append(sec.title)
        for ent in sec.entries:
            if ent.heading:
                parts.append(ent.heading)
            if ent.meta:
                parts.append(ent.meta)
            for ln in ent.lines:
                parts.append(ln.text)
    return "\n".join(p for p in parts if p)


def _find_target_context(doc: ResumeDoc, target_id: str) -> tuple[str | None, str, str]:
    """Return (section_kind, entry_heading, target_line_text)."""
    for sec in doc.sections:
        for ent in sec.entries:
            for ln in ent.lines:
                if ln.id == target_id:
                    return sec.kind, ent.heading, ln.text
            if ent.id == target_id:
                return sec.kind, ent.heading, "\n".join(ln.text for ln in ent.lines)
        if sec.id == target_id:
            return sec.kind, "", ""
    return None, "", ""


def allowed_source_for_edit(doc: ResumeDoc, edit: Edit, answers: list[Answer] | None = None) -> str:
    """Build the ONLY allowed source text for verifying an edit. Never includes the JD."""
    ans_map = {a.id: a for a in (answers or [])}
    cited_parts: list[str] = []
    for aid in edit.answer_ids:
        ans = ans_map.get(aid)
        if ans and ans.has_it:
            cited_parts.append(f"{ans.skill} {ans.detail}".strip())

    kind, heading, line_text = _find_target_context(doc, edit.target_id)
    if kind == "summary":
        base = _resume_full_text(doc)
    else:
        base = "\n".join(p for p in (heading, line_text) if p)

    return "\n".join(p for p in (base, "\n".join(cited_parts)) if p)


def _check_placeholders(new_text: str) -> list[Flag]:
    return [Flag(code="placeholder", value=m.group(0)) for m in PLACEHOLDER_RE.finditer(new_text)]


def _check_numbers(new_text: str, source: str) -> list[Flag]:
    src_nums = {_norm_num(m.group(0)) for m in NUMBER_RE.finditer(source)}
    flags: list[Flag] = []
    seen: set[str] = set()
    # Mask placeholders so numbers inside [add metric: 10%] aren't double-flagged as invented numbers.
    cleaned = PLACEHOLDER_RE.sub(" ", new_text)
    for m in NUMBER_RE.finditer(cleaned):
        raw = m.group(0).strip()
        norm = _norm_num(raw)
        if not norm or norm in src_nums or norm in seen:
            continue
        seen.add(norm)
        flags.append(Flag(code="number", value=raw))

    # Flag number words and vague scale words (e.g. "thousands", "three", "millions") missing from source.
    src_words = {m.group(0).lower() for m in NUMBER_WORDS_RE.finditer(source)}
    for m in NUMBER_WORDS_RE.finditer(cleaned):
        raw = m.group(0).strip()
        low = raw.lower()
        if low in src_words or low in seen:
            continue
        seen.add(low)
        flags.append(Flag(code="number", value=raw))
    return flags


def _check_strength(new_text: str, source: str) -> list[Flag]:
    flags: list[Flag] = []
    cleaned = PLACEHOLDER_RE.sub(" ", new_text)
    for word in STRENGTH_WORDS:
        pat = _term_pattern(word)
        if pat.search(cleaned) and not pat.search(source):
            flags.append(Flag(code="strength", value=word))
    return flags


def _is_sentence_start(text: str, pos: int) -> bool:
    before = text[:pos].rstrip()
    if not before:
        return True
    return before[-1] in ".!?\n•-"


def _check_terms(new_text: str, source: str, jd_terms: list[str] | None = None) -> list[Flag]:
    flags: list[Flag] = []
    seen: set[str] = set()
    cleaned = PLACEHOLDER_RE.sub(" ", new_text)

    def add_flag(term: str) -> None:
        key = term.strip().lower()
        if not key or key in seen:
            return
        if not _contains_term(source, term):
            seen.add(key)
            flags.append(Flag(code="term", value=term.strip()))

    # 1. Explicit JD terms (if provided) — JD is never in source, so any JD-only term flags.
    for term in jd_terms or []:
        t = term.strip()
        if t and _contains_term(cleaned, t):
            add_flag(t)

    # 2. Technical tokens with punctuation (C++, C#, .NET, CI/CD, Node.js, ...).
    for m in TECH_TOKEN_RE.finditer(cleaned):
        add_flag(m.group(0))

    # 3. Common technical terms anywhere in the text, even lowercase or sentence-start (e.g. "kubernetes", "Kubernetes-based").
    for term in COMMON_TECH_TERMS:
        if _contains_term(cleaned, term):
            add_flag(term)

    # 4. Capitalised proper nouns / tool names past sentence start.
    for m in CAP_WORD_RE.finditer(cleaned):
        word = m.group(0).rstrip(".,;:)")
        if not word:
            continue
        low = word.lower()
        if low in _COMMON_CAPS or low in seen:
            continue
        is_all_caps = word.isupper() and len(word) >= 2
        if is_all_caps or not _is_sentence_start(cleaned, m.start()):
            add_flag(word)

    return flags


def verify_text(
    new_text: str,
    allowed_source: str,
    jd_terms: list[str] | None = None,
) -> list[Flag]:
    """Run all pure verification checks on new_text against allowed_source."""
    flags: list[Flag] = []
    flags.extend(_check_placeholders(new_text))
    flags.extend(_check_numbers(new_text, allowed_source))
    flags.extend(_check_terms(new_text, allowed_source, jd_terms=jd_terms))
    flags.extend(_check_strength(new_text, allowed_source))
    return flags


def verify_edit(
    doc: ResumeDoc,
    edit: Edit,
    answers: list[Answer] | None = None,
    jd_terms: list[str] | None = None,
) -> CheckedEdit:
    """Verify a single Edit against its allowed source and return a CheckedEdit."""
    if edit.op in ("remove", "reorder"):
        return CheckedEdit(**edit.model_dump(), status="verified", flags=[])

    source = allowed_source_for_edit(doc, edit, answers)
    flags = verify_text(edit.new_text, source, jd_terms=jd_terms)
    status = "needs_review" if flags else "verified"
    return CheckedEdit(**edit.model_dump(), status=status, flags=flags)
