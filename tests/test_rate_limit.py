"""Tests for api.common.check_rate_limit (Phase 5 hardening)."""
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from api.common import _RATE_BUCKETS, check_rate_limit


def _fake_request(ip: str = "127.0.0.1", forwarded: str = ""):
    headers = {"x-forwarded-for": forwarded} if forwarded else {}
    return SimpleNamespace(headers=headers, client=SimpleNamespace(host=ip))


def test_rate_limit_allows_within_window_then_blocks_429():
    _RATE_BUCKETS.clear()
    req = _fake_request(ip="10.0.0.1")
    check_rate_limit(req, bucket="test_tailor", max_requests=2, window_s=60)
    check_rate_limit(req, bucket="test_tailor", max_requests=2, window_s=60)
    with pytest.raises(HTTPException) as exc_info:
        check_rate_limit(req, bucket="test_tailor", max_requests=2, window_s=60)
    assert exc_info.value.status_code == 429
    assert "Too many requests" in exc_info.value.detail["message"]


def test_rate_limit_isolates_forwarded_ips(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.setenv("TRUST_PROXY", "true")
    r1 = _fake_request(forwarded="203.0.113.10, 10.0.0.1")
    r2 = _fake_request(forwarded="203.0.113.11, 10.0.0.1")
    check_rate_limit(r1, bucket="test_iso", max_requests=1, window_s=60)
    check_rate_limit(r2, bucket="test_iso", max_requests=1, window_s=60)
    with pytest.raises(HTTPException):
        check_rate_limit(r1, bucket="test_iso", max_requests=1, window_s=60)
