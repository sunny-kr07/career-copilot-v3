from concurrent.futures import ThreadPoolExecutor

from pydantic import BaseModel

from core.llm import generate
from core.prompts import (
    BULLETS_SYSTEM,
    CORE_SYSTEM,
    build_bullets_prompt,
    build_core_prompt,
)
from core.schemas import Analysis, BulletFix, MissingSkill, ScoreBreakdown, SkillMatch


class AnalysisError(Exception):
    """Raised when the analysis could not be produced after all retries."""


class _Core(BaseModel):
    score_breakdown: ScoreBreakdown
    matched_skills: list[SkillMatch]
    missing_skills: list[MissingSkill]
    missing_keywords: list[str]
    summary: str


class _Bullets(BaseModel):
    bullet_fixes: list[BulletFix]


def analyze(resume: str, jd: str, max_attempts: int = 4) -> Analysis:
    with ThreadPoolExecutor(max_workers=2) as pool:
        core_future = pool.submit(
            generate, _Core, CORE_SYSTEM, build_core_prompt(resume, jd),
            max_attempts=max_attempts, error_cls=AnalysisError,
        )
        bullets_future = pool.submit(
            generate, _Bullets, BULLETS_SYSTEM, build_bullets_prompt(resume, jd),
            max_attempts=max_attempts, error_cls=AnalysisError,
        )
        core = core_future.result()  # required: raises AnalysisError on failure
        try:
            bullet_fixes = bullets_future.result().bullet_fixes
        except AnalysisError as e:
            print(f"Warning: bullet rewrites unavailable ({e})")
            bullet_fixes = []

    return Analysis(**core.model_dump(), bullet_fixes=bullet_fixes)