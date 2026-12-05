import type {
  ConflictItem,
  Conversation,
  EvaluationReport,
  MemoryGraphResponse,
  MemoryItem,
  Message,
  QueryResponse,
  SourceItem,
  TimelineEntry,
  TokenResponse,
  UserProfile,
} from "./types";

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const API_BASE = `${RAW_BASE}/api/v1`;

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 500, code = "api_error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem("memorymesh_token");
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem("memorymesh_token", token);
  } else {
    localStorage.removeItem("memorymesh_token");
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }

  if (!res.ok) {
    const errObj = (json.error as Record<string, unknown>) || {};
    const msg =
      (errObj.message as string) ||
      (json.detail as string) ||
      `Request failed with status ${res.status}`;
    throw new ApiError(msg, res.status, (errObj.code as string) || `http_${res.status}`);
  }
  return json as T;
}

export const api = {
  // Health
  health: async (): Promise<{ status: string; service?: string; api_version?: string }> => {
    const res = await fetch(`${RAW_BASE}/health`);
    if (!res.ok) throw new ApiError(`Health check failed (${res.status})`, res.status);
    return (await res.json()) as { status: string; service?: string; api_version?: string };
  },

  // Auth
  register: (payload: { email: string; password: string; name: string; preferred_language: string }) =>
    request<TokenResponse>("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<TokenResponse>("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request<{ success: boolean }>("/auth/logout", { method: "POST" }),
  me: () => request<UserProfile>("/auth/me"),

  // Dashboard & Evaluation
  dashboardStats: () => request<Record<string, unknown>>("/dashboard/stats"),
  observability: () => request<Record<string, unknown>>("/dashboard/observability"),
  seedSyntheticDemo: () => request<Record<string, unknown>>("/dashboard/seed-synthetic-demo", { method: "POST" }),
  seedGeneralDataset: () => request<Record<string, unknown>>("/dashboard/seed-general-dataset", { method: "POST" }),
  runEvaluation: () => request<EvaluationReport>("/evaluation/run", { method: "POST" }),
  latestEvaluation: () => request<EvaluationReport>("/evaluation/latest"),

  // Conversations & Messages
  listConversations: () => request<Conversation[]>("/conversations"),
  createConversation: (title: string) =>
    request<Conversation>("/conversations", { method: "POST", body: JSON.stringify({ title }) }),
  renameConversation: (id: string, title: string) =>
    request<Conversation>(`/conversations/${id}`, { method: "PATCH", body: JSON.stringify({ title }) }),
  deleteConversation: (id: string) =>
    request<{ success: boolean }>(`/conversations/${id}`, { method: "DELETE" }),
  listMessages: (convId: string) => request<Message[]>(`/conversations/${convId}/messages`),
  sendMessage: (convId: string, payload: { content: string; source_type?: string; extract_memories?: boolean }) =>
    request<{
      user_message: Message;
      assistant_message: Message;
      extracted_decisions: Array<Record<string, unknown>>;
      query_response: QueryResponse;
    }>(`/conversations/${convId}/messages`, { method: "POST", body: JSON.stringify(payload) }),

  // Ingestion & Multimodal
  ingestMemory: (payload: {
    content: string;
    source_type: string;
    reliability_score?: number;
    context_hint?: Record<string, unknown>;
  }) => request<Record<string, unknown>>("/memories/ingest", { method: "POST", body: JSON.stringify(payload) }),

  uploadFile: (file: File, sourceType = "document", conversationId?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("source_type", sourceType);
    if (conversationId) fd.append("conversation_id", conversationId);
    return request<Record<string, unknown>>("/files/upload", { method: "POST", body: fd });
  },

  transcribeAudio: (
    file: File,
    conversationId?: string,
    language?: string,
    ingestMemories = false
  ) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("ingest_memories", ingestMemories ? "true" : "false");
    if (conversationId) fd.append("conversation_id", conversationId);
    if (language) fd.append("language", language);
    return request<{
      success: boolean;
      attachment_id: string;
      transcript: string;
      language: string;
      duration: number | null;
      audio_retained: boolean;
      ingest_result: Record<string, unknown> | null;
    }>("/audio/transcribe", { method: "POST", body: fd });
  },

  retrySource: (sourceId: string) =>
    request<Record<string, unknown>>(`/memories/sources/${sourceId}/retry`, { method: "POST" }),

  // Memories & Query
  listMemories: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<MemoryItem[]>(`/memories${qs ? `?${qs}` : ""}`);
  },
  updateMemory: (id: string, payload: Record<string, unknown>) =>
    request<MemoryItem>(`/memories/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteMemory: (id: string) => request<{ success: boolean }>(`/memories/${id}`, { method: "DELETE" }),
  queryMemories: (payload: { query: string; target_language?: string; temporal_scope?: string }) =>
    request<QueryResponse>("/query", { method: "POST", body: JSON.stringify(payload) }),

  // Conflicts, Graph, Timeline, Sources
  listConflicts: (statusFilter = "all") =>
    request<ConflictItem[]>(`/conflicts?status=${encodeURIComponent(statusFilter)}`),
  resolveConflict: (id: string, payload: { action: string; reason: string }) =>
    request<ConflictItem>(`/conflicts/${id}/resolve`, { method: "POST", body: JSON.stringify(payload) }),
  getGraph: (statusFilter = "all", includeSources = true) =>
    request<MemoryGraphResponse>(
      `/graph?status=${encodeURIComponent(statusFilter)}&include_sources=${includeSources}`
    ),
  getTimeline: (entityName = "") =>
    request<{ items: TimelineEntry[]; total: number }>(
      `/timeline${entityName ? `?entity_name=${encodeURIComponent(entityName)}` : ""}`
    ),
  listSources: () => request<SourceItem[]>("/sources"),

  // Settings
  getSettings: () =>
    request<{
      preferred_language: string;
      memory_settings: Record<string, unknown>;
      retention_settings: Record<string, unknown>;
      updated_at: string;
    }>("/settings"),
  updateSettings: (payload: Record<string, unknown>) =>
    request<Record<string, unknown>>("/settings", { method: "PATCH", body: JSON.stringify(payload) }),
  deleteAccount: () => request<{ success: boolean }>("/settings/account", { method: "DELETE" }),
};
