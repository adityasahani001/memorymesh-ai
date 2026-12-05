"""Tests for authentication, JWT protection, error envelopes, and strict cross-user isolation."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import register_and_get_headers


def test_auth_flow_and_user_isolation(client: TestClient):
    headers_a = register_and_get_headers(client, "alice@example.com", "Alice")
    headers_b = register_and_get_headers(client, "bob@example.com", "Bob")

    # User A creates a conversation & ingests a private memory
    conv_resp = client.post("/api/v1/conversations", json={"title": "Alice Private"}, headers=headers_a)
    assert conv_resp.status_code == 201
    conv_id = conv_resp.json()["id"]

    msg_resp = client.post(
        f"/api/v1/conversations/{conv_id}/messages",
        json={"content": "Server A uses Python 3.10 in production."},
        headers=headers_a,
    )
    assert msg_resp.status_code == 201

    # User B cannot access User A's conversation
    b_get_conv = client.get(f"/api/v1/conversations/{conv_id}", headers=headers_b)
    assert b_get_conv.status_code == 404
    assert b_get_conv.json()["success"] is False

    # User B cannot see User A's memories or query them
    b_mems = client.get("/api/v1/memories", headers=headers_b)
    assert b_mems.status_code == 200
    assert b_mems.json() == []

    b_query = client.post(
        "/api/v1/query",
        json={"query": "What Python version does Server A use?"},
        headers=headers_b,
    )
    assert b_query.status_code == 200
    data = b_query.json()
    assert data["retrieval_status"] == "not_found"
    assert data["memories"] == []


def test_unauthenticated_access_returns_error_envelope(client: TestClient):
    resp = client.get("/api/v1/memories")
    assert resp.status_code == 401
    body = resp.json()
    assert body["success"] is False
    assert body["error"]["code"] == "http_401"
