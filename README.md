<div align="center">

# 🧠 MemoryMesh

### Conflict-Aware, Multilingual, Multimodal Long-Term AI Memory Platform

**Problem Statement:** `SNH-AI-03` &mdash; *SpectoV Hackathon*

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20+%20pgvector-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Groq](https://img.shields.io/badge/LLM-Groq%20120B%20%2B%20Whisper-F55036?style=for-the-badge)](https://groq.com/)
[![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://memorymesh-gold.vercel.app/)
[![Railway](https://img.shields.io/badge/Backend-Railway-0B0D0E?style=for-the-badge&logo=railway&logoColor=white)](https://memorymesh-ai-production.up.railway.app/docs)

> *"An intelligent memory infrastructure that understands, connects, evolves, and resolves information over time &mdash; knowing not only what is true today, but what changed, where it came from, and when sources disagree."*

[Live App (Vercel)](https://memorymesh-gold.vercel.app/) &bull; [API Docs (Railway)](https://memorymesh-ai-production.up.railway.app/docs) &bull; [Pitch Deck](DOC/MemoryMesh-Pitch-Deck.pptx) &bull; [General Dataset](datasets/memorymesh_general_dataset.json) &bull; [Quick Start](#local-development)

</div>

---

## Why MemoryMesh?

Conventional AI agents and basic RAG pipelines treat long-term memory as append-only vector storage:

> `Store -> Retrieve -> Generate`

Real-world knowledge is dynamic: facts become **outdated**, **contradictory**, **duplicated**, **context-dependent**, **partially reliable**, and **temporally invalid**. MemoryMesh replaces passive chunk retrieval with an explicit **conflict-aware lifecycle, provenance, and temporal reasoning engine**:

```mermaid
flowchart LR
    A["Multimodal Input\n(Chat / PDF / DOCX / TXT / Whisper Voice / General Dataset)"] --> B["Source Provenance\n(reliability_score: 0.40 - 0.95)"]
    B --> C["Language Detection\n(EN / HI / Hinglish / ES / PT)"]
    C --> D["Chunked Fact Extraction\n(Groq openai/gpt-oss-120b + Pydantic v2)"]
    D --> E["Memory Matcher\n(Normalized Keys + pgvector E5)"]
    E --> F["Conflict & Temporal Engine\n(Context + Reliability + Evolution)"]
    F -->|New| G1["CREATE\n(current)"]
    F -->|Verified Migration| G2["UPDATE\n(SUPERSEDES -> historical)"]
    F -->|Parallel Context| G3["COEXIST\n(COEXISTS_WITH)"]
    F -->|Duplicate| G4["MERGE\n(Shared Provenance)"]
    F -->|Low-Reliability Claim| G5["REVIEW\n(Conflict Center)"]
    G1 & G2 & G3 & G4 & G5 --> H["NetworkX Swimlane Graph\n& MemoryEvent Audit"]
    H --> I["Context-Aware Retrieval\n(Standardized Versioned JSON)"]
```

---

## Measured Comparison: Basic RAG vs. MemoryMesh

Evaluated using the built-in 12-scenario synthetic benchmark (`POST /api/v1/evaluation/run`) comparing a cosine-similarity chunk store (`top-2`) against the full MemoryMesh engine:

| Capability Metric | Conventional Basic RAG | MemoryMesh | Observed Behavior |
| :--- | :---: | :---: | :--- |
| **Current Answer Accuracy** | `0.0%` | **`100.0%`** | Basic RAG confuses duplicate/unverified `Python 3.10` chunks with current `Python 3.12`. |
| **Conflict Detection** | `0.0%` | **`100.0%`** | Flags unverified low-reliability contradictions for Conflict Center `REVIEW` instead of silent overwrite. |
| **Duplicate Handling** | `60.0%` | **`100.0%`** | Merges exact & cross-lingual (Hinglish/English) duplicates into a single record with shared provenance. |
| **Historical Retrieval Accuracy** | `100.0%` | **`100.0%`** | Preserves `valid_to` historical records and `SUPERSEDES` lineage explicitly for temporal queries. |
| **Context Separation** | `100.0%` | **`100.0%`** | Isolates `production`, `testing`, `staging`, `APAC`, and `EU` contexts via `COEXISTS_WITH` edges. |
| **Source Traceability** | `100.0%` | **`100.0%`** | Full many-to-many `memory_sources`, reliability scores, and supporting quotes per fact. |
| **Cross-User Isolation** | N/A | **`VERIFIED`** | Strict JWT + `owner_id` isolation across every table; zero cross-tenant leakage. |

**Evaluation Suite Result:** `12 / 12 Scenarios Passed (100.0%)` &bull; **Lifecycle Decision Accuracy:** `100.0%` &bull; **Temporal & Context Accuracy:** `100.0%`

---

## Key Capabilities & Enterprise UI

### 1. Warm Minimal Enterprise Dashboard & Interactive KPIs
Designed in a clean **Warm Minimal** palette (`#F7F7F4` canvas, `#F1F2EF` sidebar, `#FFFFFF` structured cards, `#426B83` accent, with **Warm Slate Dark** theme toggle):
- **Four Visually Distinct KPI Cards**:
  1. **Total Memories**: Horizontal metric layout with 7-day growth/source badge + live daily activity micro-sparkbars.
  2. **Current Memories**: Active percentage badge + segmented multi-status horizontal progress bar (`Current / Historical / Disputed`).
  3. **Historical Preserved**: Vertical timeline-node motif + superseded transition counter + latest preserved evolution.
  4. **Unresolved Conflicts**: Semantic status rail (`#C05B5B` / `#B98235` / `#398064`) + real severity split (`High` / `Medium`).
- **Double-Click & Keyboard Drill-Down (`KpiDetailDrawer`)**:
  - **Double-click** any KPI card (or press `Enter` / `Space` or click **View details**) to open a responsive right-side drawer backed by live database queries.
  - Supports **real-time search, category/scope tabs, status/severity filters, sorting, pagination**, historical value diffs (`Original -> Updated` + preservation reason), and **inline conflict resolution** (`Keep Existing`, `Accept New`, `Coexist`, `Dismiss`).
- **Live Engine Telemetry**: Tracks real backend `/health`, active LLM provider/model, embedder backend, and measured latencies (`api_ms`, `retrieval_ms`, `ingestion_ms`).

### 2. Left-to-Right Swimlane Memory Graph
Visualizes why MemoryMesh differs from flat vector stores using **NetworkX + React Flow**:
- Organizes nodes cleanly in horizontal **Entity Swimlanes**: **Entity Hub** &rarr; **Attached Memories** (`Current` green, `Historical` dashed grey linked via `SUPERSEDES`, `Disputed` red) &rarr; **Conflicts** (`INVOLVES` / `CONTRADICTS`) &rarr; **Source Provenance** (`EVIDENCED_BY`).
- Includes a plain-English legend strip, **Entity Focus Filter**, Status Filter, source toggle, direct jump links to Memory Explorer & Conflict Center, and a 1-click **Load General Dataset** button.

### 3. Three-Part Assistant Chat, Voice & Floating Copilot
- **Assistant Chat (`/chat`)**: Conversation rooms sidebar (search, rename, delete confirmation), center Markdown message feed (copy, edit & resend, regenerate), and a responsive **Response Intelligence** evidence drawer.
- **Voice Pipeline (`AudioRecorder`)**: Real-time `MediaRecorder` + Web Audio `AnalyserNode` live waveform &rarr; Groq Whisper transcription (`ingest_memories=false` edit-before-send) &rarr; editable chat composer.
- **Floating Copilot (`FloatingAssistant`)**: Persistent workspace copilot connected to live dashboard metrics and `/api/v1/query` across all authenticated pages.

---

## General Multi-Domain Dataset (`datasets/`)

To evaluate and demonstrate conflict-aware memory beyond trivial examples, MemoryMesh includes a curated **General Multi-Domain Dataset**:
- **[datasets/memorymesh_general_dataset.json](datasets/memorymesh_general_dataset.json)**: 14 structured core lifecycle steps + 5 extended Hinglish/incident scenarios spanning **Cloud Infrastructure, Auth Security Policy, Regional Billing Limits (`APAC` vs `EU`), Enterprise Support SLA, Release Governance**, and verification queries.
- **[datasets/memorymesh_general_knowledge.txt](datasets/memorymesh_general_knowledge.txt)**: Plain-text enterprise knowledge brief ready for file attachment ingestion tests in Assistant Chat or Guide.
- **1-Click Live Seeder (`POST /api/v1/dashboard/seed-general-dataset`)**: Available directly in **Dashboard** and **Memory Graph**, running all 14 statements through the real ingestion & conflict engine to produce **35 graph nodes, 41 edges, 5 entity hubs (`Server A`, `Auth Service`, `Payment Gateway`, `Support SLA`, `Release Pipeline`), 8 current memories, 2 historical preserved versions, and 3 unresolved conflicts**.

---

## Application Modules

| Module | Route | Capabilities |
| :--- | :--- | :--- |
| **Auth** | `/` (logged out) | Split-screen neural canvas, Sign In / Create Account, password visibility toggle, language preference |
| **Dashboard** | `/` | Warm Minimal KPIs with double-click detail drawer, real-data charts, activity feed, recent chats, live telemetry |
| **Guide & Query Lab** | `/guide` | Interactive pipeline walkthrough, 1-click sample fact ingestion, live `/api/v1/query` JSON inspector |
| **Assistant Chat** | `/chat` | Multi-room chat, source reliability selector, doc upload (`.pdf/.docx/.txt/.json`), Whisper voice input, Evidence panel |
| **Memory Explorer** | `/memories` | Search, category/status filters, direct fact ingestion, temporal windows, lineage & provenance inspector |
| **Conflict Center** | `/conflicts` | Side-by-side claim comparison, reliability weights, severity tags, 4 live resolution actions |
| **Memory Graph** | `/graph` | Swimlane React Flow visualization, Entity focus selector, `SUPERSEDES` / `CONTRADICTS` / `COEXISTS_WITH` inspection |
| **Timeline** | `/timeline` | Chronological `MemoryEvent` audit feed (`CREATED`, `UPDATED`, `SUPERSEDED`, `COEXISTED`, `MERGED`, `DISPUTED`, `RESOLVED`) |
| **Source Explorer** | `/sources` | Source reliability inspection, linked extracted memories, retryable failed extractions |
| **Eval & RAG Bench** | `/evaluation` | Live 12-scenario evaluation suite (`S01–S12`) + measured Basic RAG baseline comparison |
| **Settings** | `/settings` | Warm Minimal Light / Dark theme toggle, display name, language preference, audio/history retention, account deletion |

---

## Versioned REST API (`/api/v1`)

| Domain | Endpoints |
| :--- | :--- |
| **Health** | `GET /health` |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| **Conversations** | `POST /conversations`, `GET /conversations`, `GET/PATCH/DELETE /conversations/{id}`, `POST/GET /conversations/{id}/messages` |
| **Ingestion & Audio** | `POST /memories/ingest`, `POST /memories/sources/{source_id}/retry`, `POST /files/upload`, `POST /audio/transcribe` |
| **Memories & Entities** | `GET /memories` *(supports `search`, `status`, `scope`, `sort_by`, `sort_dir`, `limit`, `offset`, plus replacement/reason lineage)*, `GET/PATCH/DELETE /memories/{id}`, `POST/GET /entities` |
| **Query & Intelligence** | `POST /query`, `GET /graph`, `GET /conflicts`, `GET /conflicts/{id}`, `POST /conflicts/{id}/resolve`, `GET /timeline`, `GET /sources`, `GET /sources/{id}` |
| **Dashboard & Eval** | `GET /dashboard/stats`, `GET /dashboard/observability`, `POST /dashboard/seed-synthetic-demo`, `POST /dashboard/seed-general-dataset`, `POST /evaluation/run`, `GET /evaluation/latest` |
| **Settings** | `GET/PATCH /settings`, `DELETE /settings/account` |

---

## Project Structure

```text
MemoryMesh/
├── backend/
│   ├── alembic/                 # PostgreSQL + pgvector migrations (0001_initial_schema)
│   ├── app/
│   │   ├── api/v1/              # Versioned FastAPI routers
│   │   ├── core/                # Config, DB session, JWT/bcrypt security, rate limit, metrics
│   │   ├── data/                # Curated live multi-domain dataset seeder steps
│   │   ├── models/              # 13 SQLAlchemy models (Postgres pgvector + SQLite compatible)
│   │   ├── providers/           # LLMProvider interface, GroqProvider, FallbackRuleProvider
│   │   ├── schemas/             # Pydantic v2 request/response contracts
│   │   └── services/            # Ingestion, extraction, matcher, conflict, temporal, graph, retrieval, eval
│   ├── tests/                   # Automated pytest suite
│   ├── Dockerfile
│   ├── railway.toml
│   ├── requirements.txt
│   └── requirements-ml.txt      # Optional sentence-transformers runtime (multilingual-e5-base)
├── datasets/
│   ├── memorymesh_general_dataset.json   # 14 core + 5 multilingual scenarios + eval queries
│   └── memorymesh_general_knowledge.txt  # Upload-ready knowledge brief
├── DOC/
│   ├── MemoryMesh-Pitch-Deck.pptx        # 7-slide hackathon pitch deck
│   └── Sample PPT - NeuroRoute-Pitch-Deck.pptx.pdf
├── frontend/
│   ├── src/
│   │   ├── api/                 # Typed REST client & TypeScript models
│   │   ├── components/          # Layout, KpiDetailDrawer, FloatingAssistant, AudioRecorder, InteractiveCard, StatusBadge
│   │   ├── context/             # AuthContext, ThemeContext (Warm Minimal Light + Warm Slate Dark)
│   │   └── pages/               # 10 SaaS modules + Auth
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

uvicorn app.main:app --app-dir backend --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (Swagger UI at `http://localhost:8000/docs`).

### 3. Production Build & Automated Tests
```bash
# Frontend TypeScript check & Vite bundle
cd frontend && npm run build

# Backend pytest suite (Windows PowerShell with local SQLite override)
$env:DATABASE_URL="sqlite:///./pytest_lifespan.db"; cd backend; ..\.venv\Scripts\python.exe -m pytest tests -v

# Linux/macOS
DATABASE_URL="sqlite:///./pytest_lifespan.db" PYTHONPATH=backend pytest backend/tests -v
```

---

## Cloud Deployment

### Option A: Single-Repo Cloud (Neon PostgreSQL + Railway + Vercel)
1. **Database (`neon.tech`)**: Provision PostgreSQL 16 with `pgvector`; Alembic runs `0001_initial_schema` automatically on backend startup to create all 13 tables.
2. **Backend (`railway.com`)**: Connect `adityasahani001/memorymesh-ai` using [railway.toml](railway.toml) (`backend/Dockerfile`), configure `PORT=8000`, `APP_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY`, `EMBEDDING_PREFER_LOCAL_TRANSFORMER=false`, `FRONTEND_URL`, and `CORS_ORIGINS`.
3. **Frontend (`vercel.com`)**: Connect `adityasahani001/memorymesh-ai`, configure `VITE_API_BASE_URL` to the Railway HTTPS URL, and deploy using [vercel.json](vercel.json).

### Option B: Docker Compose (All-in-One)
```bash
cp .env.example .env
docker compose up --build -d
```
Launches `pgvector/pgvector:pg16`, FastAPI + Alembic migrations, and Nginx serving the React production build on `http://localhost`.
