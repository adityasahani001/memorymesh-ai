FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Optionally install local sentence-transformers embedding model runtime (set true on >=2GB RAM hosts)
ARG INSTALL_LOCAL_EMBEDDER=false
COPY backend/requirements-ml.txt ./requirements-ml.txt
RUN if [ "$INSTALL_LOCAL_EMBEDDER" = "true" ]; then pip install --no-cache-dir -r requirements-ml.txt; fi

COPY backend /app

RUN mkdir -p /app/uploads

EXPOSE 8000

CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
