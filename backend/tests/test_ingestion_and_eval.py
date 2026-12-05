"""Tests for document upload ingestion, source failure retry, and evaluation/RAG baseline comparison."""

from __future__ import annotations

from io import BytesIO
from unittest.mock import patch

from fastapi.testclient import TestClient

from tests.conftest import register_and_get_headers


def test_file_upload_txt_and_learning_progress(client: TestClient):
    headers = register_and_get_headers(client, "docs@example.com", "Doc User")

    content = b"I completed Python basics last week and started learning OOP yesterday."
    resp = client.post(
        "/api/v1/files/upload",
        files={"file": ("progress.txt", BytesIO(content), "text/plain")},
        data={"source_type": "document"},
        headers=headers,
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["success"] is True
    decisions = body["ingest_result"]["decisions"]
    values = {d["entity"]: d["value"] for d in decisions}
    assert values.get("Python basics") == "Completed"
    assert values.get("OOP") == "In progress"


def test_failed_source_is_preserved_and_retryable(client: TestClient):
    headers = register_and_get_headers(client, "retry@example.com", "Retry User")

    with patch(
        "app.providers.fallback_provider.FallbackRuleProvider.extract_memories",
        side_effect=RuntimeError("Simulated temporary extraction error"),
    ):
        resp = client.post(
            "/api/v1/memories/ingest",
            json={"content": "Server Z uses Python 3.12 in production.", "source_type": "api_event"},
            headers=headers,
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data["success"] is False
        assert data["processing_status"] == "failed"
        source_id = data["source_id"]

    # Retry now succeeds without losing the original source
    retry_resp = client.post(f"/api/v1/memories/sources/{source_id}/retry", headers=headers)
    assert retry_resp.status_code == 200
    assert retry_resp.json()["processing_status"] == "processed"
    assert retry_resp.json()["decisions"][0]["decision"] == "CREATE"


def test_evaluation_and_rag_baseline_endpoint(client: TestClient):
    headers = register_and_get_headers(client, "eval@example.com", "Evaluator")
    resp = client.post("/api/v1/evaluation/run", headers=headers)
    assert resp.status_code == 200
    report = resp.json()
    assert report["total_scenarios"] == 12
    assert report["passed_scenarios"] == 12
    assert report["cross_user_isolation_passed"] is True
    assert len(report["rag_comparison"]) == 6


def test_large_multi_paragraph_ingestion_extracts_all_facts(client: TestClient):
    headers = register_and_get_headers(client, "large@example.com", "Large Input User")
    lines = [
        f"Server S{i} uses Python 3.{(i % 3) + 10} in production."
        for i in range(1, 16)
    ]
    padding = "\n" + ("Additional operational audit context paragraph.\n" * 80)
    big_payload = "\n".join(lines) + padding
    assert len(big_payload) > 4000

    resp = client.post(
        "/api/v1/memories/ingest",
        json={"content": big_payload, "source_type": "official_report"},
        headers=headers,
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["memories_created"] == 15
    stored = client.get("/api/v1/memories", headers=headers).json()
    assert len(stored) == 15


def test_audio_transcribe_pipeline_validation_and_edit_first_mode(client: TestClient):
    headers = register_and_get_headers(client, "voice@example.com", "Voice User")

    # Empty audio recording should return 400
    empty_resp = client.post(
        "/api/v1/audio/transcribe",
        files={"file": ("empty.webm", BytesIO(b""), "audio/webm")},
        data={"ingest_memories": "false"},
        headers=headers,
    )
    assert empty_resp.status_code == 400

    # Valid audio with ingest_memories=false returns transcript for composer editing without storing yet
    with patch(
        "app.providers.fallback_provider.FallbackRuleProvider.transcribe_audio",
        return_value={
            "text": "Server V uses Python 3.12 in production.",
            "language": "en",
            "duration": 2.4,
            "model": "whisper-large-v3",
        },
    ):
        resp = client.post(
            "/api/v1/audio/transcribe",
            files={"file": ("clip.webm", BytesIO(b"RIFFfakeaudiodata"), "audio/webm")},
            data={"ingest_memories": "false"},
            headers=headers,
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["transcript"] == "Server V uses Python 3.12 in production."
    assert body["ingest_result"] is None
    assert body["audio_retained"] is False
    assert client.get("/api/v1/memories", headers=headers).json() == []
