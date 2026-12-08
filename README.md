<div align="center">

# 🧠 MemoryMesh

### Conflict-Aware, Multilingual, Multimodal Long-Term AI Memory Platform

**Track:** `SNH-AI-03` &mdash; *MemoryMesh: Conflict-Aware Long-Term AI Memory (SpectoV Hackathon)*

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20+%20pgvector-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://github.com/pgvector/pgvector)
[![Groq](https://img.shields.io/badge/Groq-GPT--OSS%20120B%20%2B%20Whisper-F55036?style=for-the-badge)](https://groq.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-398064?style=for-the-badge)](LICENSE)

> *"An intelligent memory infrastructure that understands, connects, evolves, and resolves information over time &mdash; knowing not only what is true today, but what changed, where it came from, and when sources conflict."*

[Live App (Vercel)](https://memorymesh-gold.vercel.app/) &bull; [API Docs (Railway)](https://memorymesh-ai-production.up.railway.app/docs) &bull; [Pitch Deck](DOC/MemoryMesh-Pitch-Deck.pptx) &bull; [Quick Start](#-clone--quick-start) &bull; [Contributing](#-contributing) &bull; [Author](#-author--connect)

</div>

---

## 📋 Table of Contents

- [Why MemoryMesh?](#-why-memorymesh)
- [Basic RAG vs. MemoryMesh](#-measured-benchmark-basic-rag-vs-memorymesh)
- [Core Architecture & Capabilities](#-core-architecture--capabilities)
- [Warm Minimal SaaS UI & Interactive Features](#-warm-minimal-saas-ui--interactive-features)
- [General Multi-Domain Dataset](#-general-multi-domain-dataset-datasets)
- [REST API Reference](#-versioned-rest-api-apiv1)
- [Project Structure](#-project-structure)
- [Clone & Quick Start](#-clone--quick-start)
- [Deployment](#-deployment)
- [Contributing](#-contributing)
- [Author & Connect](#-author--connect)
- [License](#-license)

---

## 💡 Why MemoryMesh?

Conventional AI agents and basic RAG pipelines treat long-term memory as append-only vector storage:

> `Store -> Retrieve -> Generate`

In real-world systems, information continuously becomes **outdated**, **contradictory**, **duplicated**, **context-dependent**, **partially reliable**, and **temporally invalid**. MemoryMesh replaces passive chunk retrieval with an explicit **6-stage conflict-aware lifecycle and provenance engine**:

```mermaid
flowchart LR
    A["Multimodal Input\n(Chat / PDF / DOCX / TXT / Whisper Voice / General Dataset)"] --> B["Source Provenance\n(reliability_score: 0.40 - 0.95)"]
    B --> C["Language Detection\n(EN / HI / Hinglish / ES / PT)"]
    C --> D["Chunked Fact Extraction\n(Groq openai/gpt-oss-120b + Pydantic v2)"]
    D --> E["Memory Matcher\n(Normalized Keys + pgvector E5)"]
    E --> F["Conflict & Temporal Engine\n(Context + Reliability + Evolution)"]
    F -->|New Fact| G1["CREATE\n(current)"]
    F -->|Verified Migration| G2["UPDATE\n(SUPERSEDES -> historical)"]
    F -->|Parallel Context| G3["COEXIST\n(COEXISTS_WITH)"]
    F -->|Duplicate| G4["MERGE\n(Shared Provenance)"]
    F -->|Low Reliability| G5["REVIEW\n(Conflict Center)"]
    G1 & G2 & G3 & G4 & G5 --> H["NetworkX Swimlane Graph\n& MemoryEvent Audit"]
    H --> I["Context-Aware Retrieval\n(Standardized Versioned JSON)"]
```

---

## 📊 Measured Benchmark: Basic RAG vs. MemoryMesh

Evaluated via the built-in 12-scenario synthetic benchmark (`POST /api/v1/evaluation/run`) comparing a cosine-similarity chunk baseline (`top-2`) against the MemoryMesh lifecycle engine:

| Capability Metric | Basic RAG Baseline | MemoryMesh | Observed Engineering Behavior |
| :--- | :---: | :---: | :--- |
| **Current Answer Accuracy** | `0.0%` | **`100.0%`** | Basic RAG lets repeated/unverified `Python 3.10` chunks outrank `Python 3.12`. |
| **Conflict Detection** | `0.0%` | **`100.0%`** | Flags low-reliability contradictions (`0.40`) for **Conflict Center** `REVIEW` instead of blind overwrite. |
| **Duplicate Handling** | `60.0%` | **`100.0%`** | Merges exact & cross-lingual (Hinglish/English) duplicates and links shared provenance. |
| **Historical Retrieval** | `100.0%` | **`100.0%`** | Separates `valid_to` historical records with explicit `SUPERSEDES` lineage & reason. |
| **Context Separation** | `100.0%` | **`100.0%`** | Isolates `production`, `testing`, `staging`, `APAC`, and `EU` scopes via `COEXISTS_WITH`. |
| **Source Traceability** | `100.0%` | **`100.0%`** | Many-to-many `memory_sources`, reliability scores, and exact supporting quotes per claim. |
| **Cross-User Isolation** | N/A | **`VERIFIED`** | Strict JWT + `owner_id` filtering on every table; zero cross-tenant leakage. |

> **Benchmark Summary:** `12 / 12 Scenarios Passed (100.0%)` &bull; **Lifecycle Decision Accuracy:** `100.0%` &bull; **Temporal & Context Accuracy:** `100.0%`

---

## 🏗 Core Architecture & Capabilities

- **Strict Chat History vs. Long-Term Memory Separation**: `conversations` and `messages` retain verbatim chat dialogue while greetings/noise never pollute structured facts (`memories`, `entities`, `sources`, `memory_sources`, `memory_relationships`, `conflicts`, `conflict_memories`, `memory_events`).
- **Large-Scale & Multimodal Ingestion**: Accepts up to **250,000-character** text payloads and **20 MB** file uploads (`.pdf`, `.docx`, `.txt`, `.md`, `.json`, audio) with paragraph chunking and retryable source-first persistence.
- **Provider-Independent AI Layer (`LLMProvider`)**: Uses `GroqProvider` (`openai/gpt-oss-120b` + `whisper-large-v3` with structured JSON validation, retries, and backoff) alongside a deterministic multilingual `FallbackRuleProvider`.
- **Voice Pipeline (`MediaRecorder -> AnalyserNode -> Whisper`)**: Captures browser audio with a live frequency waveform, transcribes cleanly without auto-polluting memory (`ingest_memories=false`), and inserts an editable transcript directly into the composer.
- **Security & Multi-Tenant Isolation**: JWT authentication, bcrypt hashing, sliding-window rate limiting, strict per-user `owner_id` scoping, and permanent account data deletion.

---

## 🎨 Warm Minimal SaaS UI & Interactive Features

Built in a calm, information-dense **Warm Minimal** palette (`#F7F7F4` background, `#F1F2EF` sidebar, `#FFFFFF` cards, `#426B83` accent, semantic `#398064` / `#B98235` / `#C05B5B`) with a **Warm Slate Dark** theme toggle:

| Module | Route | Highlights |
| :--- | :--- | :--- |
| **Dashboard** | `/` | 4 visually distinct KPI cards (sparkbars, segmented breakdown, timeline motif, severity rail). **Double-click** (or press `Enter`/`Space` or click *View details*) on any KPI card to open **`KpiDetailDrawer`** with live search, category/severity filters, sorting, pagination, historical version diffs, and inline conflict resolution. |
| **Memory Graph** | `/graph` | Horizontal **Entity Swimlane Graph** (`Entity Hub -> Current / Historical SUPERSEDES / Disputed Memories -> Conflicts -> Source Provenance`) with plain-English legend, entity focus filter, and 1-click dataset seeding. |
| **Assistant Chat** | `/chat` | 3-part layout: conversation sidebar (search/rename/delete), Markdown message stream (copy, edit & resend, regenerate), Whisper voice recorder, doc upload, and responsive **Response Intelligence** evidence drawer. |
| **Floating Copilot** | Persistent | Bottom-right MemoryMesh Copilot wired to live dashboard counts and `/api/v1/query` across every authenticated view. |
| **Memory Explorer** | `/memories` | Search, category/status filters, direct fact ingestion, temporal validity windows, and lineage panel. |
| **Conflict Center** | `/conflicts` | Side-by-side comparison of competing claims, source reliability scores, severity pills, and 4 resolution actions (`Keep Existing`, `Accept New`, `Coexist`, `Dismiss`). |
| **Guide & Query Lab** | `/guide` | Step-by-step system walkthrough, 1-click sample ingestion, and raw `/api/v1/query` JSON inspector. |
| **Timeline & Sources** | `/timeline`, `/sources` | Complete `MemoryEvent` audit trail and source retry console. |
| **Eval & Settings** | `/evaluation`, `/settings` | Live 12-scenario evaluation suite (`S01–S12`), Warm Minimal Light/Dark theme switch, language preference, and retention controls. |

---

## 📦 General Multi-Domain Dataset (`datasets/`)

To evaluate MemoryMesh on realistic, multi-entity enterprise knowledge rather than toy snippets:
- **[datasets/memorymesh_general_dataset.json](datasets/memorymesh_general_dataset.json)**: 14 structured core steps + 5 extended Hinglish/incident scenarios spanning **Cloud Infrastructure, Auth Security Policy, Regional Billing (`APAC` vs `EU`), Enterprise Support SLA, Release Governance**, and verification queries.
- **[datasets/memorymesh_general_knowledge.txt](datasets/memorymesh_general_knowledge.txt)**: Upload-ready enterprise brief for document ingestion workflows.
- **Live 1-Click Seeder (`POST /api/v1/dashboard/seed-general-dataset`)**: Available in **Dashboard** and **Memory Graph**, running all 14 statements through the live ingestion engine to create **35 graph nodes, 41 edges, 5 entity hubs (`Server A`, `Auth Service`, `Payment Gateway`, `Support SLA`, `Release Pipeline`), 8 current memories, 2 historical preserved versions, and 3 unresolved conflicts**.

---

## 🔌 Versioned REST API (`/api/v1`)

| Domain | Endpoints |
| :--- | :--- |
| **Health** | `GET /health` |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| **Conversations** | `POST /conversations`, `GET /conversations`, `GET/PATCH/DELETE /conversations/{id}`, `POST/GET /conversations/{id}/messages` |
| **Ingestion & Voice** | `POST /memories/ingest`, `POST /memories/sources/{source_id}/retry`, `POST /files/upload`, `POST /audio/transcribe` |
| **Memories & Entities** | `GET /memories` *(supports `search`, `status`, `scope`, `sort_by`, `sort_dir`, `limit`, `offset`)*, `GET/PATCH/DELETE /memories/{id}`, `POST/GET /entities` |
| **Intelligence** | `POST /query`, `GET /graph`, `GET /conflicts`, `GET /conflicts/{id}`, `POST /conflicts/{id}/resolve`, `GET /timeline`, `GET /sources`, `GET /sources/{id}` |
| **Dashboard & Eval** | `GET /dashboard/stats`, `GET /dashboard/observability`, `POST /dashboard/seed-synthetic-demo`, `POST /dashboard/seed-general-dataset`, `POST /evaluation/run`, `GET /evaluation/latest` |
| **Settings** | `GET/PATCH /settings`, `DELETE /settings/account` |

---

## 🗂 Project Structure

```text
MemoryMesh/
├── backend/
│   ├── alembic/                      # PostgreSQL + pgvector migrations (0001_initial_schema)
│   ├── app/
│   │   ├── api/v1/                   # FastAPI versioned routers
│   │   ├── core/                     # Config, DB session, JWT/bcrypt, rate limiter, metrics
│   │   ├── data/                     # Curated multi-domain dataset seeder
│   │   ├── models/                   # 13 SQLAlchemy models (Postgres pgvector + SQLite)
│   │   ├── providers/                # LLMProvider, GroqProvider, FallbackRuleProvider
│   │   ├── schemas/                  # Pydantic v2 contracts
│   │   └── services/                 # Ingestion, extraction, matcher, conflict, temporal, graph, retrieval, eval
│   ├── tests/                        # Automated pytest suite
│   ├── Dockerfile
│   └── requirements.txt
├── datasets/                         # Multi-domain JSON dataset & plain-text brief
├── DOC/
│   └── MemoryMesh-Pitch-Deck.pptx    # 7-slide hackathon presentation deck
├── frontend/
│   ├── src/
│   │   ├── api/                      # Typed API client & interfaces
│   │   ├── components/               # KpiDetailDrawer, FloatingAssistant, AudioRecorder, Layout, StatusBadge
│   │   ├── context/                  # AuthContext, ThemeContext (Warm Minimal Light & Dark)
│   │   └── pages/                    # 10 SaaS modules + split-screen Auth
│   └── vercel.json
├── docker-compose.yml
├── railway.toml
├── vercel.json
├── .env.example
└── LICENSE
```

---

## 🚀 Clone & Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/adityasahani001/memorymesh-ai.git
cd memorymesh-ai
cp .env.example .env
```

### 2. Configure Environment Variables (`.env`)
| Variable | Purpose | Default / Example |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL + pgvector URL (or SQLite for dev) | `sqlite:///./memorymesh.db` |
| `JWT_SECRET` | Signing secret for JWT sessions (>=32 chars) | `change-this-to-a-long-random-secret...` |
| `LLM_PROVIDER` | Primary provider (`groq` or `fallback`) | `groq` |
| `GROQ_API_KEY` | Groq API key for LLM extraction & Whisper | *(empty uses `FallbackRuleProvider`)* |
| `GROQ_MODEL` | Active Groq chat model | `openai/gpt-oss-120b` |
| `EMBEDDING_PREFER_LOCAL_TRANSFORMER` | Load local `multilingual-e5-base` vs CPU fallback | `false` on lightweight containers |
| `CORS_ORIGINS` | Allowed frontend origins | `http://localhost:5173` |

### 3. Run Backend (FastAPI)
```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux / macOS:      source .venv/bin/activate
pip install -r backend/requirements.txt

uvicorn app.main:app --app-dir backend --reload --port 8000
```

### 4. Run Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser (API Swagger docs at **`http://localhost:8000/docs`**).

### 5. Build & Run Checks
```bash
# Frontend TypeScript & Vite production build
cd frontend && npm run build

# Backend pytest suite (Windows PowerShell)
$env:DATABASE_URL="sqlite:///./pytest_lifespan.db"; cd backend; ..\.venv\Scripts\python.exe -m pytest tests -v

# Backend pytest suite (Linux / macOS)
DATABASE_URL="sqlite:///./pytest_lifespan.db" PYTHONPATH=backend pytest backend/tests -v
```

---

## ☁️ Deployment

- **Single-Repo Cloud (Neon pgvector + Railway + Vercel)**:
  - **Neon (`neon.tech`)**: Provision PostgreSQL 16 (`pgvector`); Alembic automatically runs migrations on backend startup.
  - **Railway (`railway.com`)**: Deploy via [railway.toml](railway.toml) (`backend/Dockerfile`) with `DATABASE_URL`, `JWT_SECRET`, `GROQ_API_KEY`, `CORS_ORIGINS`, and `EMBEDDING_PREFER_LOCAL_TRANSFORMER=false`.
  - **Vercel (`vercel.com`)**: Connect this repository using [vercel.json](vercel.json) and set `VITE_API_BASE_URL` to your Railway HTTPS URL.
- **Docker Compose**:
  ```bash
  docker compose up --build -d
  ```

---

## 🤝 Contributing

Contributions, bug reports, dataset scenarios, and feature ideas are welcome!

1. **Fork** this repository (`github.com/adityasahani001/memorymesh-ai`).
2. **Create a feature branch**:
   ```bash
   git checkout -b feat/your-feature-name
   ```
3. **Commit clean, focused changes** and verify both builds pass (`cd frontend && npm run build` and backend `pytest`).
4. **Open a Pull Request** describing the change, affected endpoints/components, and how you tested it.

---

## 👨‍💻 Author & Connect

**Built with ❤️ by Aditya Sahani**

Let's connect and build something awesome together:
- 💼 [LinkedIn](https://www.linkedin.com/in/aditya-sahani-0955b02ab/)
- 🐙 [GitHub](https://github.com/adityasahani001)
- 📧 [Email Me](mailto:aditya.sahani.cs27@iilm.edu)

---

## 📄 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for full terms.
