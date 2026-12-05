"""Memory Graph, Timeline, Source Explorer, and Evaluation schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


class GraphNode(BaseModel):
    id: str
    node_type: str  # entity | memory | source | conflict
    label: str
    status: Optional[str] = None
    data: dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    relationship_type: str
    label: str
    metadata: dict[str, Any] = Field(default_factory=dict)


class MemoryGraphResponse(BaseModel):
    nodes: list[GraphNode] = Field(default_factory=list)
    edges: list[GraphEdge] = Field(default_factory=list)
    stats: dict[str, Any] = Field(default_factory=dict)


class TimelineEntry(BaseModel):
    id: str
    memory_id: str
    entity_name: str
    attribute: str
    value: str
    context: dict[str, Any]
    status: str
    event_type: str
    reason: str
    source_id: Optional[str] = None
    valid_from: Optional[datetime] = None
    valid_to: Optional[datetime] = None
    created_at: datetime
    previous_state: Optional[dict[str, Any]] = None
    new_state: Optional[dict[str, Any]] = None


class TimelineResponse(BaseModel):
    items: list[TimelineEntry] = Field(default_factory=list)
    total: int = 0


class SourceOut(BaseModel):
    id: str
    owner_id: str
    conversation_id: Optional[str] = None
    attachment_id: Optional[str] = None
    source_type: str
    reliability_score: float
    original_content: str
    original_content_reference: str
    original_language: str
    processing_status: str
    error_message: Optional[str] = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    linked_memories: list[dict[str, Any]] = Field(default_factory=list)


class EvaluationScenarioResult(BaseModel):
    scenario_id: str
    category: str
    description: str
    expected_decision: str
    actual_decision: str
    passed: bool
    latency_ms: float
    details: dict[str, Any] = Field(default_factory=dict)


class RAGComparisonMetric(BaseModel):
    metric: str
    basic_rag: float
    memorymesh: float
    unit: str = "ratio"
    notes: str = ""


class EvaluationReport(BaseModel):
    run_at: datetime
    total_scenarios: int
    passed_scenarios: int
    lifecycle_decision_accuracy: float
    conflict_detection_precision: float
    conflict_detection_recall: float
    temporal_retrieval_accuracy: float
    context_separation_accuracy: float
    provenance_completeness: float
    cross_user_isolation_passed: bool
    schema_validity_rate: float
    avg_latency_ms: float
    scenario_results: list[EvaluationScenarioResult] = Field(default_factory=list)
    rag_comparison: list[RAGComparisonMetric] = Field(default_factory=list)
