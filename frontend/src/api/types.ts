export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  preferred_language: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message_preview?: string | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender: "user" | "assistant" | "system";
  content: string;
  language: string;
  message_type: string;
  source_id: string | null;
  attachment_id: string | null;
  processing_status: string;
  created_at: string;
}

export interface DecisionDetail {
  decision: string;
  memory_id?: string | null;
  affected_memory_ids: string[];
  conflict_id?: string | null;
  entity: string;
  attribute: string;
  value: string;
  context: Record<string, unknown>;
  reason: string;
  confidence: number;
}

export interface MemorySourceSummary {
  source_id: string;
  source_type: string;
  reliability_score: number;
  evidence_type: string;
  supporting_text: string;
  extraction_method: string;
  original_language: string;
  created_at: string;
}

export interface MemoryItem {
  id: string;
  owner_id: string;
  entity_id: string | null;
  conversation_id: string | null;
  scope: string;
  entity_name: string;
  attribute: string;
  value: string;
  normalized_value: string;
  context: Record<string, unknown>;
  language: string;
  confidence: number;
  status: "current" | "historical" | "disputed" | "superseded" | "archived";
  valid_from: string | null;
  valid_to: string | null;
  created_at: string;
  updated_at: string;
  superseded_by: string | null;
  superseded_by_value?: string | null;
  preservation_reason?: string | null;
  sources: MemorySourceSummary[];
}

export interface ConflictItem {
  id: string;
  owner_id: string;
  conflict_type: string;
  status: string;
  decision: string;
  suggested_decision: string;
  confidence: number;
  reason: string;
  created_at: string;
  resolved_at: string | null;
  memories: Array<{
    role: string;
    memory: MemoryItem;
  }>;
}

export interface GraphNodeData {
  id: string;
  node_type: "entity" | "memory" | "source" | "conflict";
  label: string;
  status?: string | null;
  data: Record<string, unknown>;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  relationship_type: string;
  label: string;
  metadata: Record<string, unknown>;
}

export interface MemoryGraphResponse {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  stats: Record<string, number>;
}

export interface TimelineEntry {
  id: string;
  memory_id: string;
  entity_name: string;
  attribute: string;
  value: string;
  context: Record<string, unknown>;
  status: string;
  event_type: string;
  reason: string;
  source_id: string | null;
  valid_from: string | null;
  valid_to: string | null;
  created_at: string;
  previous_state: Record<string, unknown> | null;
  new_state: Record<string, unknown> | null;
}

export interface SourceItem {
  id: string;
  owner_id: string;
  conversation_id: string | null;
  attachment_id: string | null;
  source_type: string;
  reliability_score: number;
  original_content: string;
  original_content_reference: string;
  original_language: string;
  processing_status: string;
  error_message: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  linked_memories: Array<{
    memory_id: string;
    entity_name: string;
    attribute: string;
    value: string;
    status: string;
    evidence_type: string;
  }>;
}

export interface QueryResponse {
  success: boolean;
  schema_version: string;
  query_id: string;
  user_id: string;
  answer: {
    text: string;
    confidence: number;
    language: string;
    explanation: string;
  };
  memories: MemoryItem[];
  historical_memories: MemoryItem[];
  conflicts: Array<Record<string, unknown>>;
  sources: Array<Record<string, unknown>>;
  temporal_scope: string;
  retrieval_status: "found" | "not_found" | "partial" | "conflict_unresolved";
}

export interface EvaluationReport {
  run_at: string;
  total_scenarios: number;
  passed_scenarios: number;
  lifecycle_decision_accuracy: number;
  conflict_detection_precision: number;
  conflict_detection_recall: number;
  temporal_retrieval_accuracy: number;
  context_separation_accuracy: number;
  provenance_completeness: number;
  cross_user_isolation_passed: boolean;
  schema_validity_rate: number;
  avg_latency_ms: number;
  scenario_results: Array<{
    scenario_id: string;
    category: string;
    description: string;
    expected_decision: string;
    actual_decision: string;
    passed: boolean;
    latency_ms: number;
    details: Record<string, unknown>;
  }>;
  rag_comparison: Array<{
    metric: string;
    basic_rag: number;
    memorymesh: number;
    unit: string;
    notes: string;
  }>;
}
