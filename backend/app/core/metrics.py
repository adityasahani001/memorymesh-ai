"""In-process observability metrics tracker for MemoryMesh pipelines."""

from __future__ import annotations

from collections import defaultdict
from threading import Lock
from typing import Any


class MetricsCollector:
    """Tracks real measured latencies, token counts, provider errors, and lifecycle counts."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._latencies_ms: dict[str, list[float]] = defaultdict(list)
        self._counters: dict[str, int] = defaultdict(int)

    def record_latency(self, stage: str, elapsed_ms: float) -> None:
        with self._lock:
            bucket = self._latencies_ms[stage]
            bucket.append(round(elapsed_ms, 2))
            if len(bucket) > 500:
                del bucket[:-500]

    def increment(self, metric: str, value: int = 1) -> None:
        with self._lock:
            self._counters[metric] += value

    def snapshot(self) -> dict[str, Any]:
        with self._lock:
            avg_latencies = {
                stage: round(sum(vals) / len(vals), 2) if vals else 0.0
                for stage, vals in self._latencies_ms.items()
            }
            p95_latencies = {}
            for stage, vals in self._latencies_ms.items():
                if not vals:
                    p95_latencies[stage] = 0.0
                else:
                    ordered = sorted(vals)
                    idx = min(len(ordered) - 1, int(0.95 * (len(ordered) - 1)))
                    p95_latencies[stage] = ordered[idx]
            return {
                "counters": dict(self._counters),
                "avg_latency_ms": avg_latencies,
                "p95_latency_ms": p95_latencies,
                "sample_counts": {k: len(v) for k, v in self._latencies_ms.items()},
            }


metrics = MetricsCollector()
