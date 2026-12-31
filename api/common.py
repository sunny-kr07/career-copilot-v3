"""Shared helpers for FastAPI route modules."""
import os
import re

from fastapi import HTTPException

from app.ui_helpers import friendly_error
from core import config

_SECRET_ENV = ("GOOGLE_API_KEY", "GEMINI_API_KEY", "ADZUNA_APP_KEY", "ADZUNA_APP_ID", "JOBSPY_PROXIES")
_SECRET_PATTERNS = (
    re.compile(r"AIza[0-9A-Za-z_\-]{20,}"),                      # Google API keys
    re.compile(r"(?i)([?&](?:key|api_key|app_key)=)[^&\s\"']+"),  # keys in URLs
    re.compile(r"://[^/@\s:]+:[^/@\s]+@"),                        # user:pass@ in URLs / proxies
)


def redact(text: str) -> str:
    """Strip API keys and proxy credentials from text before it is sent to the browser or logged."""
    text = str(text)
    for name in _SECRET_ENV:
        for value in filter(None, (v.strip() for v in os.getenv(name, "").split(","))):
            if len(value) >= 6:
                text = text.replace(value, "[redacted]")
    text = _SECRET_PATTERNS[0].sub("[redacted]", text)
    text = _SECRET_PATTERNS[1].sub(r"\1[redacted]", text)
    return _SECRET_PATTERNS[2].sub("://[redacted]@", text)


def limit() -> int:
    return getattr(config, "MAX_INPUT_CHARS", 30_000)


def fail(error: Exception, status: int = 502) -> HTTPException:
    return HTTPException(
        status_code=status,
        detail={"message": friendly_error(error), "technical": redact(error)},
    )
