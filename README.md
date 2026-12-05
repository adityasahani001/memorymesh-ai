<div align="center">

# 🧠 MemoryMesh

### Conflict-Aware, Multilingual, Multimodal Long-Term AI Memory Platform

**Problem Statement:** `SNH-AI-03` &mdash; *SpectoV Hackathon*

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20+%20pgvector-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Groq](https://img.shields.io/badge/LLM-Groq%20%2B%20Whisper-F55036?style=for-the-badge)](https://groq.com/)

> *"An intelligent memory infrastructure that helps AI systems understand not only what they know, but also what changed, what is still valid, where information came from, and why they should trust it."*

[Live Frontend (Vercel)](https://memorymesh-gold.vercel.app/) &bull; [Live Backend API (Railway)](https://memorymesh-ai-production.up.railway.app/docs) &bull; [Architecture](#architecture--lifecycle-pipeline) &bull; [API Reference](#versioned-rest-api-apiv1) &bull; [Quick Start](#local-development)

</div>

---

## Why MemoryMesh?

Conventional AI memory systems and basic RAG treat memory as:

> `Store -> Retrieve -> Generate`

Real-world knowledge is messy: facts become **outdated**, **contradictory**, **duplicated**, **context-dependent**, **partially reliable**, and **temporally invalid**. MemoryMesh replaces passive chunk storage with an explicit **memory lifecycle and conflict-resolution engine**:

```mermaid
flowchart LR
    A["Multimodal Input\n(Chat / PDF / DOCX / Voice / API)"] --> B["Source Storage\n(Provenance & Reliability)"]
    B --> C["Language Detection\n(EN / HI / Hinglish / ES / PT)"]
    C --> D["Chunked Fact Extraction\n(Groq LLM + Pydantic)"]
    D --> E["Memory Matcher\n(Exact + pgvector E5)"]
    E --> F["Conflict Engine\n(Hybrid Rules + LLM)"]
    F -->|New| G1["CREATE"]
    F -->|Verified Migration| G2["UPDATE (Preserve History)"]
    F -->|Different Context| G3["COEXIST"]
    F -->|Duplicate| G4["MERGE Evidence"]
    F -->|Low Reliability / Ambiguous| G5["REVIEW (Conflict Center)"]
    G1 & G2 & G3 & G4 & G5 --> H["Memory Graph & Audit Timeline"]
    H --> I["Context-Aware Retrieval\n(Standardized Versioned JSON)"]
```

---

## Basic RAG vs. MemoryMesh

| Capability | Conventional Basic RAG | MemoryMesh |
| :--- | :--- | :--- |
| **Outdated Info** (`3.10` &rarr; `3.12`) | Appends chunks; old & new compete in top-$k$ | Marks `3.10` as `historical` (`valid_to`), promotes `3.12` to `current`, creates `SUPERSEDES` edge |
| **Contradictory / Unverified Claims** | Silently surfaces whichever chunk has higher cosine score | Never assumes newest is true; flags low-reliability claims as `disputed` for **Conflict Center** `REVIEW` |
| **Context-Dependent Facts** | Mixes `production` and `testing` chunks together | Enforces context isolation & `COEXISTS_WITH` edges across environments |
| **Duplicate Inputs** | Stores redundant chunks repeatedly | Detects exact & cross-lingual duplicates (`MERGE`) and attaches corroborating `MemorySource` links |
| **Temporal Validity** | No `valid_from` / `valid_to` awareness | Distinguishes `current`, `historical`, `superseded`, `disputed`, and `archived` states |
| **Provenance & Explainability** | Chunk text only | Full many-to-many `memory_sources`, reliability weights, `memory_events` audit log, and visual graph |
| **Cross-Language Retrieval** | Struggles across Romanized Hindi (Hinglish) & English | Multilingual normalization + E5 (`query:` / `passage:`) matching across EN, HI, Hinglish, ES, PT |

---

## Core Architecture

1. **Strict Separation of Chat History & Long-Term Memory**:
   - `conversations` + `messages` store dialogue verbatim. Simple greetings stay in chat history without polluting long-term memory.
   - `memories`, `entities`, `sources`, `memory_sources`, `memory_relationships`, `conflicts`, `conflict_memories`, and `memory_events` manage structured facts transactionally.
2. **Large-Scale & Multimodal Ingestion**:
   - Supports up to **250,000-character** text payloads and **20 MB** file uploads (`.pdf`, `.docx`, `.txt`, `.md`, `.json`, audio).
   - Paragraph-chunked extraction extracts all facts across multi-section reports rather than truncating after the first match.
   - Source-first persistence ensures failed extractions are preserved and retryable via `POST /api/v1/memories/sources/{id}/retry`.
3. **Provider-Independent LLM Abstraction (`LLMProvider`)**:
   - `GroqProvider`: configurable chat model (`openai/gpt-oss-120b` default, `llama-3.3-70b-versatile` fallback) with structured JSON validation, timeouts, retries, rate-limit backoff, and Whisper (`whisper-large-v3`) audio transcription.
   - `FallbackRuleProvider`: deterministic multilingual rule engine when no API key is configured or the upstream provider is unavailable.
4. **Multi-User Isolation & Security**:
   - JWT authentication, bcrypt password hashing, sliding-window rate limiting, strict `owner_id` scoping on every query and resource, and full account/data deletion.

---

## Application Pages

| Page | Purpose |
| :--- | :--- |
| **Landing & Auth** | Split SaaS hero + isolated workspace sign-in / registration with preferred language selection |
| **Dashboard** | 4-step interactive workflow banner, KPI cards, 1-click synthetic conflict demo, recent lifecycle feed, and engine telemetry |
| **Workflow & Guide** | Tab-by-tab walkthrough, 1-click sample fact ingestion, and live `/api/v1/query` JSON inspector |
| **Assistant Chat** | Multi-room ChatGPT-style interface with source reliability selector, doc upload, browser voice recorder, and starter prompts |
| **Memory Explorer** | Search, sort, and filter structured memories with full provenance & validity inspector |
| **Conflict Center** | Side-by-side comparison of conflicting claims with **Keep Existing**, **Accept New (Supersede)**, **Coexist**, and **Dismiss** |
| **Memory Graph** | Interactive React Flow graph backed by NetworkX (`Entity`, `Memory`, `Conflict`, `Source` nodes + status filters) |
| **Timeline** | Chronological audit log of every `CREATED`, `SUPERSEDED`, `COEXISTED`, `MERGED`, `DISPUTED`, and `RESOLVED` event |
| **Source Explorer** | Raw source inspection, reliability scores, linked memories, and failed-extraction retry |
| **Eval & RAG Bench** | Live 12-scenario synthetic evaluation suite + real measured Basic RAG baseline comparison |
| **Settings** | Language preference, auto-extraction toggle, audio retention privacy control, and account deletion |

---

## Standardized Query Response Contract (`POST /api/v1/query`)

Every query returns a versioned, consistent envelope (`retrieval_status`: `found | not_found | partial | conflict_unresolved`):

```json
{
  "success": true,
  "schema_version": "1.0.0",
  "query_id": "query_a1b2c3d4e5",
  "user_id": "user_uuid",
  "answer": {
    "text": "Server A (environment=production) — python_version: Python 3.12 (status: current).",
    "confidence": 0.95,
    "language": "en",
    "explanation": "Grounded in 1 memory record(s) and 1 source(s)."
  },
  "memories": [],
  "historical_memories": [],
  "conflicts": [],
  "sources": [],
  "temporal_scope": "current",
  "retrieval_status": "found"
}
```

---

## Versioned REST API (`/api/v1`)

| Domain | Endpoints |
| :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| **Conversations** | `POST /conversations`, `GET /conversations`, `GET/PATCH/DELETE /conversations/{id}`, `POST/GET /conversations/{id}/messages` |
| **Ingestion** | `POST /memories/ingest`, `POST /memories/sources/{source_id}/retry`, `POST /files/upload`, `POST /audio/transcribe` |
| **Memories & Entities** | `GET /memories`, `GET/PATCH/DELETE /memories/{id}`, `POST/GET /entities` |
| **Query & Intelligence** | `POST /query`, `GET /graph`, `GET /conflicts`, `GET /conflicts/{id}`, `POST /conflicts/{id}/resolve`, `GET /timeline`, `GET /sources`, `GET /sources/{id}` |
| **Evaluation & Settings** | `POST /evaluation/run`, `GET /evaluation/latest`, `GET /dashboard/stats`, `GET /dashboard/observability`, `GET/PATCH /settings`, `DELETE /settings/account` |

---

## Project Structure

```text
MemoryMesh/
├── backend/
│   ├── alembic/                 # PostgreSQL + pgvector migrations (0001_initial_schema)
│   ├── app/
│   │   ├── api/v1/              # Versioned FastAPI routers
│   │   ├── core/                # Config, DB session, JWT/bcrypt security, rate limit, metrics
│   │   ├── models/              # 13 SQLAlchemy models (portable Postgres pgvector + SQLite)
│   │   ├── providers/           # LLMProvider interface, GroqProvider, FallbackRuleProvider
│   │   ├── schemas/             # Pydantic v2 request/response contracts
│   │   └── services/            # Ingestion, extraction, matcher, conflict, decision, temporal, graph, retrieval, eval
│   ├── tests/                   # Automated pytest suite
│   ├── Dockerfile
│   ├── railway.toml
│   ├── requirements.txt
│   └── requirements-ml.txt      # Optional sentence-transformers runtime (intfloat/multilingual-e5-base)
├── frontend/
│   ├── src/
│   │   ├── api/                 # Typed API client & TypeScript contracts
│   │   ├── components/          # Layout, AudioRecorder, StatusBadge
│   │   ├── context/             # AuthContext
│   │   └── pages/               # 10 full SaaS pages (Dashboard, Guide, Chat, Explorer, Conflicts, Graph, Timeline, Sources, Eval, Settings)
│   ├── Dockerfile
│   └── vercel.json
├── nginx/nginx.conf
├── docker-compose.yml
├── railway.toml
├── vercel.json
└── .env.example
```

---

## Local Development

### 1. Backend (FastAPI)
```bash
cp .env.example .env
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements.txt
# Optional full local E5 embeddings (requires ~3GB disk & 2GB+ RAM):
# pip install -r backend/requirements-ml.txt

uvicorn app.main:app --app-dir backend --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (API Swagger docs at `http://localhost:8000/docs`).

### 3. Run Automated Tests
```bash
# Windows PowerShell:
$env:PYTHONPATH = "backend"; .\.venv\Scripts\python.exe -m pytest backend\tests -v

# Linux/macOS:
PYTHONPATH=backend pytest backend/tests -v
```

---

## Deployment

### Option A: Docker Compose (All-in-One)
```bash
cp .env.example .env
docker compose up --build -d
```
Runs `pgvector/pgvector:pg16`, FastAPI + Alembic migrations, and Nginx serving the React bundle at `http://localhost`.

### Option B: Single-Repo Cloud (Railway Backend + Neon pgvector + Vercel Frontend)
1. **Database (`neon.tech`)**: Create a free PostgreSQL project (built-in `pgvector`); Alembic creates the extension and all 13 tables automatically on boot.
2. **Backend (`railway.com`)**: Deploy this repo using root [railway.toml](railway.toml) (`backend/Dockerfile`), set `PORT=8000`, `APP_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY`, `EMBEDDING_PREFER_LOCAL_TRANSFORMER=false`, `FRONTEND_URL`, and `CORS_ORIGINS`, and expose port `8000`.
3. **Frontend (`vercel.com`)**: Import this repo with Root Directory `frontend`, set `VITE_API_BASE_URL` to your Railway HTTPS URL, and deploy.
