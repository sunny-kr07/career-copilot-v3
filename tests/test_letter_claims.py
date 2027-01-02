"""Tests for cover letter unsupported-claim checking (Issue 2)."""
from fastapi.testclient import TestClient

from api import server
from core.generators import find_unsupported_claims, find_violations

client = TestClient(server.app)

RESUME = (
    "Meera Deshmukh\n"
    "Backend engineer with 3 years of experience building Python and PostgreSQL APIs.\n"
    "Maintained settlement endpoints serving 200 users.\n"
)


def test_truthful_letter_produces_zero_warnings():
    letter = (
        "Dear Hiring Manager,\n\n"
        "I am excited to apply for the Backend Engineer role at Orbit Labs. "
        "Over 3 years, I have worked with Python and PostgreSQL APIs, including "
        "settlement endpoints serving 200 users.\n\n"
        "I would welcome the chance to discuss how my experience fits Orbit Labs.\n\n"
        "Sincerely,\nMeera Deshmukh"
    )
    assert find_violations(letter) == []
    assert find_unsupported_claims(letter, RESUME, company="Orbit Labs", role="Backend Engineer") == []


def test_flags_unsupported_numbers_tools_and_strength_words_without_cap_heuristic():
    letter = (
        "Dear Hiring Manager,\n\n"
        "At Orbit Labs, I hope to bring my skills as a Backend Engineer. "
        "I spearheaded a Kubernetes service that doubled throughput with 200ms latency using Docker. "
        "I also admire Acme's Engineering Culture.\n\n"
        "Sincerely,\nMeera Deshmukh"
    )
    warnings = find_unsupported_claims(letter, RESUME, company="Orbit Labs", role="Backend Engineer", jd_terms=["Terraform"])
    by_code = {(w["code"], w["value"].lower()) for w in warnings}
    assert ("number", "doubled") in by_code
    assert ("number", "200ms") in by_code
    assert ("term", "kubernetes") in by_code
    assert ("term", "docker") in by_code
    assert ("strength", "spearheaded") in by_code
    # Capitalised ordinary words like "Culture" / "Acme" must NOT trigger cap-word heuristic
    assert not any(w["value"].lower() in ("culture", "engineering", "acme") for w in warnings)


def test_growing_into_exempts_only_the_missing_skill_not_numbers_or_other_claims():
    letter = (
        "Dear Hiring Manager,\n\n"
        "I'm keen to build on my experience with Python by growing into Kubernetes, "
        "where I doubled cluster scale by 50%.\n\n"
        "Sincerely,\nMeera Deshmukh"
    )
    warnings = find_unsupported_claims(letter, RESUME, jd_terms=["Kubernetes"])
    by_code = {(w["code"], w["value"].lower()) for w in warnings}
    assert ("term", "kubernetes") not in by_code
    assert ("number", "doubled") in by_code
    assert ("number", "50%") in by_code

    # Leading dot on .NET must be preserved when exempting after "growing into"
    dotnet_letter = "I am keen to build on Python by growing into .NET."
    assert find_unsupported_claims(dotnet_letter, RESUME, jd_terms=[".NET"]) == []


def test_company_and_role_names_are_exempt():
    letter = (
        "Dear Hiring Manager,\n\n"
        "I am applying for the Senior Kubernetes Engineer role at GoCloud.\n\n"
        "Sincerely,\nMeera Deshmukh"
    )
    warnings = find_unsupported_claims(
        letter,
        RESUME,
        company="GoCloud",
        role="Senior Kubernetes Engineer",
        jd_terms=["Kubernetes"],
    )
    assert warnings == []


def test_letter_check_endpoint_keeps_flagged_and_returns_claim_warnings():
    resp = client.post(
        "/api/letter/check",
        json={
            "text": "I have no experience with Docker, and I spearheaded Redis caching for 90% speedup.",
            "resume": RESUME,
            "company": "Orbit Labs",
            "role": "Backend Engineer",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "no experience" in data["flagged"]
    vals = {w["value"].lower() for w in data["claim_warnings"]}
    assert "docker" in vals
    assert "spearheaded" in vals
    assert "90%" in vals
