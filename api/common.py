"""Shared helpers for FastAPI route modules."""
from collections import defaultdict, deque
import os
import re
import time

from fastapi import HTTPException, Request

from app.ui_helpers import friendly_error
from core import config

_SECRET_ENV = ("GOOGLE_API_KEY", "GEMINI_API_KEY", "ADZUNA_APP_KEY", "ADZUNA_APP_ID", "JOBSPY_PROXIES")
_SECRET_PATTERNS = (
    re.compile(r"AIza[0-9A-Za-z_\-]{20,}"),                      # Google API keys
    re.compile(r"(?i)([?&](?:key|api_key|app_key)=)[^&\s\"']+"),  # keys in URLs
    re.compile(r"://[^/@\s:]+:[^/@\s]+@"),                        # user:pass@ in URLs / proxies
)
_RATE_BUCKETS: dict[tuple[str, str], deque[float]] = defaultdict(deque)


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


def _trust_proxy() -> bool:
    return os.getenv("TRUST_PROXY", "").strip().lower() in ("1", "true", "yes")


def check_rate_limit(request: Request, bucket: str, max_requests: int = 12, window_s: int = 60) -> None:
    """Simple in-memory sliding-window per-client rate limiter (raises HTTP 429 on excess).

    Ignores X-Forwarded-For unless TRUST_PROXY=true so callers cannot spoof IPs directly.
    """
    forwarded = request.headers.get("x-forwarded-for", "") if _trust_proxy() else ""
    client_ip = (
        forwarded.split(",")[0].strip()
        if forwarded
        else (request.client.host if request.client else "local")
    )
    key = (bucket, client_ip)
    now = time.monotonic()
    hits = _RATE_BUCKETS[key]
    while hits and now - hits[0] >= window_s:
        hits.popleft()
    if len(hits) >= max_requests:
        raise HTTPException(
            status_code=429,
            detail={"message": "Too many requests. Please wait a minute and try again."},
        )
    hits.append(now)


def fail(error: Exception, status: int = 502) -> HTTPException:
    return HTTPException(
        status_code=status,
        detail={"message": friendly_error(error), "technical": redact(error)},
    )
