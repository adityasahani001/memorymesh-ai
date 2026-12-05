# MemoryMesh — Conflict-Aware Long-Term AI Memory

**Problem Statement:** `SNH-AI-03 — MemoryMesh: Conflict-Aware Long-Term AI Memory` (SpectoV Hackathon)

MemoryMesh is a multilingual, multimodal, conflict-aware long-term AI memory platform built around an explicit lifecycle engine:

```
Ingest -> Extract -> Match -> Detect Conflicts -> Decide (CREATE / UPDATE / COEXIST / MERGE / REJECT / REVIEW) -> Transactional Update -> Graph & Provenance -> Explainable Retrieval
```

## Key Capabilities
- **Strict Separation of Concerns**: Conversation history (`conversations`, `messages`) is strictly isolated from structured long-term memories (`memories`, `sources`, `memory_relationships`, `conflicts`, `memory_events`). Simple greetings do not pollute long-term memory.
- **Conflict-Aware Lifecycle Engine**:
  - **Outdated Information**: Supersedes old values as `historical` (`valid_to` + `superseded_by`) while preserving full evidence and `SUPERSEDES` graph edges.
  - **Contradictory / Unreliable Sources**: Never blindly assumes the newest claim is true; flags low-reliability or ambiguous contradictions for human review (`REVIEW` + `disputed`).
  - **Context-Dependent Facts**: Separates environments/contexts (`production` vs `testing` -> `COEXIST`).
  - **Duplicates**: Merges exact and cross-lingual duplicates into existing records while attaching corroborating `MemorySource` links.
  - **Temporal Reasoning**: Tracks `created_at`, `updated_at`, `valid_from`, and `valid_to` from actual evidence.
- **Multilingual Intelligence**: Supports English, Hindi, Hinglish, Spanish, and Portuguese with `intfloat/multilingual-e5-base` (`query:` / `passage:` prefixes) and cross-language matching.
- **Multimodal Ingestion**: Unified pipeline across text chat, PDF/DOCX/TXT/JSON documents, browser voice recording + file upload (Groq Whisper `whisper-large-v3`), and developer API events.
- **Provider-Independent LLM Abstraction**: `LLMProvider` interface with `GroqProvider` (`openai/gpt-oss-120b` default, `llama-3.3-70b-versatile` fallback, `whisper-large-v3` audio) and deterministic fallback when Groq is unavailable.
- **Multi-User Isolation & Security**: JWT authentication, bcrypt password hashing, strict `owner_id` scoping on every resource, rate limiting, and consistent JSON error/query envelopes.

## Architecture & Stack
- **Backend**: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, NetworkX
- **Database**: PostgreSQL 16 + `pgvector` (`VECTOR(768)`) in Docker/production; SQLite fallback for quick local dev/testing
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Flow (`@xyflow/react`)
- **Deployment**: Docker Compose + Nginx reverse proxy

## Quick Start (Docker Compose)
1. Copy environment configuration and add your Groq API key:
   ```bash
   cp .env.example .env
   ```
2. Launch PostgreSQL + pgvector, FastAPI backend (with Alembic migrations), and Nginx/React frontend:
   ```bash
   docker compose up --build -d
   ```
3. Open `http://localhost` in your browser (API docs at `http://localhost/docs`).

## Single-Repo Cloud Deployment (Railway Backend + Vercel Frontend)
1. **Backend + PostgreSQL (`pgvector`) on Railway**:
   - Create a Railway project and add a **PostgreSQL with pgvector** database service.
   - Add a service from this GitHub repo with **Root Directory** set to `backend` (uses `backend/railway.toml`).
   - Set environment variables:
     - `APP_ENV=production`
     - `DATABASE_URL=${{Postgres.DATABASE_URL}}` (auto-normalized to `postgresql+psycopg://`)
     - `JWT_SECRET=<strong-random-32+-char-secret>`
     - `GROQ_API_KEY=<your-groq-api-key>`
     - `FRONTEND_URL=https://<your-app>.vercel.app`
     - `CORS_ORIGINS=https://<your-app>.vercel.app`
2. **Frontend on Vercel**:
   - Import this GitHub repo in Vercel with **Root Directory** set to `frontend` (uses `frontend/vercel.json` for SPA routing).
   - Set `VITE_API_BASE_URL=https://<your-railway-backend>.up.railway.app`.

## Local Development (Without Docker)
### Backend
```bash
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements.txt
# Optional full E5 transformer runtime:
# pip install -r backend/requirements-ml.txt
cd backend
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Running Tests
```bash
# From repo root:
PYTHONPATH=backend pytest backend/tests -v
```

## API Surface (`/api/v1`)
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- **Conversations**: `POST/GET /conversations`, `GET/PATCH/DELETE /conversations/{id}`, `POST/GET /conversations/{id}/messages`
- **Ingestion**: `POST /memories/ingest`, `POST /memories/sources/{source_id}/retry`, `POST /files/upload`, `POST /audio/transcribe`
- **Memories & Entities**: `GET/PATCH/DELETE /memories/{id}`, `GET /memories`, `POST/GET /entities`
- **Query**: `POST /query` (versioned standardized response with `memories`, `historical_memories`, `conflicts`, `sources`, `retrieval_status`)
- **Intelligence**: `GET /graph`, `GET /conflicts`, `POST /conflicts/{id}/resolve`, `GET /timeline`, `GET /sources`
- **Evaluation & Telemetry**: `POST /evaluation/run`, `GET /evaluation/latest`, `GET /dashboard/stats`, `GET /dashboard/observability`
