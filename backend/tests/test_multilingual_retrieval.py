"""Tests for multilingual (English + Hinglish) cross-language memory matching & retrieval."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import register_and_get_headers


def test_hinglish_and_english_cross_language_retrieval(client: TestClient):
    headers = register_and_get_headers(client, "hindi_user@example.com", "Rohan")

    # Input 1 in Hinglish
    r1 = client.post(
        "/api/v1/memories/ingest",
        json={"content": "Main production mein Python 3.10 use kar raha hoon.", "source_type": "chat"},
        headers=headers,
    )
    assert r1.status_code == 201
    assert r1.json()["detected_language"] == "hinglish"

    # Input 2 in English (migration)
    r2 = client.post(
        "/api/v1/memories/ingest",
        json={"content": "Our production server has been migrated to Python 3.12.", "source_type": "official_report"},
        headers=headers,
    )
    assert r2.status_code == 201
    assert r2.json()["decisions"][0]["decision"] == "UPDATE"

    # Input 3 query in Hinglish -> retrieves Python 3.12 and responds in Hinglish
    q = client.post(
        "/api/v1/query",
        json={"query": "Abhi production mein kaunsa Python version hai?"},
        headers=headers,
    )
    assert q.status_code == 200
    data = q.json()
    assert data["answer"]["language"] == "hinglish"
    assert "3.12" in data["answer"]["text"]
    assert any("3.12" in m["value"] for m in data["memories"])
