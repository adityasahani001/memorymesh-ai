"""Tests for the complete memory lifecycle: CREATE, UPDATE, COEXIST, MERGE, REVIEW, Graph & Timeline."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import register_and_get_headers


def test_full_conflict_aware_lifecycle_and_graph(client: TestClient):
    headers = register_and_get_headers(client, "admin@example.com", "Admin")

    # 1. Simple greeting stays out of long-term memory
    conv = client.post("/api/v1/conversations", json={"title": "Infra"}, headers=headers).json()
    greet = client.post(
        f"/api/v1/conversations/{conv['id']}/messages",
        json={"content": "Hello!"},
        headers=headers,
    )
    assert greet.status_code == 201
    assert greet.json()["extracted_decisions"] == []
    assert client.get("/api/v1/memories", headers=headers).json() == []

    # 2. Initial fact -> CREATE
    r1 = client.post(
        "/api/v1/memories/ingest",
        json={"content": "Server A uses Python 3.10 in production.", "source_type": "official_report"},
        headers=headers,
    )
    assert r1.status_code == 201
    assert r1.json()["decisions"][0]["decision"] == "CREATE"

    # 3. Duplicate fact -> MERGE (no duplicate record created)
    r_dup = client.post(
        "/api/v1/memories/ingest",
        json={"content": "Server A uses Python 3.10 in production.", "source_type": "chat"},
        headers=headers,
    )
    assert r_dup.status_code == 201
    assert r_dup.json()["decisions"][0]["decision"] == "MERGE"
    assert len(client.get("/api/v1/memories", headers=headers).json()) == 1

    # 4. Migration update -> UPDATE (3.10 preserved as historical, 3.12 current)
    r2 = client.post(
        "/api/v1/memories/ingest",
        json={"content": "On 2026-12-03, Server A was migrated to Python 3.12 in production.", "source_type": "official_report"},
        headers=headers,
    )
    assert r2.status_code == 201
    assert r2.json()["decisions"][0]["decision"] == "UPDATE"

    # 5. Context-dependent fact -> COEXIST
    r3 = client.post(
        "/api/v1/memories/ingest",
        json={"content": "Server A testing environment uses Python 3.10.", "source_type": "official_report"},
        headers=headers,
    )
    assert r3.status_code == 201
    assert r3.json()["decisions"][0]["decision"] == "COEXIST"

    # 6. Unverified contradicting source -> REVIEW (must NOT overwrite 3.12!)
    r4 = client.post(
        "/api/v1/memories/ingest",
        json={"content": "Server A uses Python 3.10 in production.", "source_type": "unverified_message"},
        headers=headers,
    )
    assert r4.status_code == 201
    assert r4.json()["decisions"][0]["decision"] == "REVIEW"
    conflict_id = r4.json()["decisions"][0]["conflict_id"]
    assert conflict_id

    # 7. Query current production version -> 3.12 with unresolved conflict flag
    q_curr = client.post(
        "/api/v1/query",
        json={"query": "What Python version is currently running in production on Server A?"},
        headers=headers,
    ).json()
    assert q_curr["schema_version"] == "1.0.0"
    assert q_curr["retrieval_status"] == "conflict_unresolved"
    assert any("3.12" in m["value"] for m in q_curr["memories"])
    assert not any("3.10" in m["value"] and m["status"] == "current" and (m.get("context") or {}).get("environment") == "production" for m in q_curr["memories"])

    # 8. Query historical production version -> 3.10 in historical_memories
    q_hist = client.post(
        "/api/v1/query",
        json={"query": "Which version did Server A use previously in production?"},
        headers=headers,
    ).json()
    assert any("3.10" in m["value"] for m in q_hist["historical_memories"])

    # 9. Resolve conflict by keeping existing 3.12
    res_conf = client.post(
        f"/api/v1/conflicts/{conflict_id}/resolve",
        json={"action": "KEEP_EXISTING", "reason": "Confirmed via official deployment report."},
        headers=headers,
    )
    assert res_conf.status_code == 200
    assert res_conf.json()["status"] == "resolved"

    # 10. Graph & Timeline reflect relationships and events
    graph = client.get("/api/v1/graph", headers=headers).json()
    rel_types = {e["relationship_type"] for e in graph["edges"]}
    assert "SUPERSEDES" in rel_types
    assert "COEXISTS_WITH" in rel_types

    timeline = client.get("/api/v1/timeline", headers=headers).json()
    assert timeline["total"] >= 4
