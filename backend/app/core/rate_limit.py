"""Simple sliding-window rate limiter middleware for API protection."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import get_settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-client sliding-window rate limiter."""

    def __init__(self, app):
        super().__init__(app)
        self._hits: dict[str, Deque[float]] = defaultdict(deque)
        self._lock = Lock()

    async def dispatch(self, request: Request, call_next):
        if request.url.path in ("/health", "/api/v1/health", "/docs", "/openapi.json"):
            return await call_next(request)

        settings = get_settings()
        limit = settings.rate_limit_per_minute
        if limit <= 0:
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        window_start = now - 60.0

        with self._lock:
            queue = self._hits[client_ip]
            while queue and queue[0] < window_start:
                queue.popleft()
            if len(queue) >= limit:
                return JSONResponse(
                    status_code=429,
                    content={
                        "success": False,
                        "api_version": settings.api_version,
                        "error": {
                            "code": "rate_limit_exceeded",
                            "message": "Too many requests. Please slow down and retry shortly.",
                        },
                    },
                )
            queue.append(now)

        return await call_next(request)
