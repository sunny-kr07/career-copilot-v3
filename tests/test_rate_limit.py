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
    monkeypatch.setenv("TRUSTED_PROXY_HOPS", "1")
    # Real client IP is appended by the trusted proxy as the rightmost entry.
    r1 = _fake_request(forwarded="198.51.100.1, 203.0.113.10")
    r2 = _fake_request(forwarded="198.51.100.1, 203.0.113.11")
    check_rate_limit(r1, bucket="test_iso", max_requests=1, window_s=60)
    check_rate_limit(r2, bucket="test_iso", max_requests=1, window_s=60)
    with pytest.raises(HTTPException):
        check_rate_limit(r1, bucket="test_iso", max_requests=1, window_s=60)


def test_rate_limit_blocks_spoofed_leftmost_forwarded_ip(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.setenv("TRUSTED_PROXY_HOPS", "1")
    r1 = _fake_request(forwarded="10.0.0.1, 203.0.113.10")
    r2 = _fake_request(forwarded="10.0.0.2, 203.0.113.10")
    check_rate_limit(r1, bucket="test_spoof", max_requests=1, window_s=60)
    with pytest.raises(HTTPException) as exc_info:
        check_rate_limit(r2, bucket="test_spoof", max_requests=1, window_s=60)
    assert exc_info.value.status_code == 429


def test_rate_limit_ignores_forwarded_when_hops_unset_or_zero(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.delenv("TRUSTED_PROXY_HOPS", raising=False)
    monkeypatch.setenv("TRUST_PROXY", "true")  # legacy flag alone must not trust index 0
    r1 = _fake_request(ip="127.0.0.1", forwarded="203.0.113.10")
    r2 = _fake_request(ip="127.0.0.1", forwarded="203.0.113.11")
    check_rate_limit(r1, bucket="test_zero", max_requests=1, window_s=60)
    with pytest.raises(HTTPException) as exc_info:
        check_rate_limit(r2, bucket="test_zero", max_requests=1, window_s=60)
    assert exc_info.value.status_code == 429


def test_rate_limit_supports_multiple_trusted_proxy_hops(monkeypatch):
    _RATE_BUCKETS.clear()
    monkeypatch.setenv("TRUSTED_PROXY_HOPS", "2")
    # Format: <spoofed>, <real-client>, <edge-proxy>
    r1 = _fake_request(forwarded="1.1.1.1, 203.0.113.5, 10.0.0.1")
    r2 = _fake_request(forwarded="2.2.2.2, 203.0.113.5, 10.0.0.1")
    r3 = _fake_request(forwarded="2.2.2.2, 203.0.113.6, 10.0.0.1")
    check_rate_limit(r1, bucket="test_2hops", max_requests=1, window_s=60)
    with pytest.raises(HTTPException):
        check_rate_limit(r2, bucket="test_2hops", max_requests=1, window_s=60)
    check_rate_limit(r3, bucket="test_2hops", max_requests=1, window_s=60)
