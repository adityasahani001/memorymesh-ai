"""FastAPI application entry point with CORS, rate limiting, consistent error envelopes, and DB initialization."""

from __future__ import annotations

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.core.database import init_db
from app.core.logging import get_logger
from app.core.metrics import metrics
from app.core.rate_limit import RateLimitMiddleware

logger = get_logger("main")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Initializing MemoryMesh database schema")
    init_db()
    yield


settings = get_settings()

app = FastAPI(
    title="MemoryMesh — Conflict-Aware Long-Term AI Memory",
    version=settings.api_version,
    description=(
        "Multilingual, multimodal, conflict-aware long-term AI memory platform "
        "with lifecycle management, temporal reasoning, provenance tracking, and explainable retrieval."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware)


@app.middleware("http")
async def record_api_latency(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    metrics.record_latency("api_ms", elapsed_ms)
    return response


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "api_version": settings.api_version,
            "error": {
                "code": f"http_{exc.status_code}",
                "message": str(exc.detail),
            },
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "api_version": settings.api_version,
            "error": {
                "code": "validation_error",
                "message": "Invalid request payload or parameters.",
                "details": {"errors": exc.errors()},
            },
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled server error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "api_version": settings.api_version,
            "error": {
                "code": "internal_server_error",
                "message": "An unexpected error occurred.",
            },
        },
    )


@app.get("/", tags=["Health"])
def root_info() -> dict:
    return {
        "status": "ok",
        "service": "MemoryMesh",
        "api_version": settings.api_version,
        "health": "/health",
        "docs": "/docs",
    }


@app.get("/health", tags=["Health"])
def root_health() -> dict:
    return {"status": "ok", "service": "MemoryMesh", "api_version": settings.api_version}


app.include_router(api_v1_router)
