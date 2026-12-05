"""Curated general multi-domain dataset for demonstrating MemoryMesh at scale."""

from __future__ import annotations

GENERAL_DATASET_STEPS: list[tuple[str, str]] = [
    ("Server A uses Python 3.10 in production.", "official_report"),
    ("On 2026-12-03, Server A was migrated to Python 3.12 in production.", "official_report"),
    ("Server A testing environment uses Python 3.10.", "official_report"),
    ("Server A uses Python 3.10 in production.", "unverified_message"),
    ("Auth Service token expiry is 24 hours in production.", "official_report"),
    ("On 2026-12-04, Auth Service token expiry was updated to 15 minutes in production.", "official_report"),
    ("Auth Service token expiry is 60 minutes in staging.", "official_report"),
    ("Payment Gateway daily transaction limit is 50000 USD in APAC region.", "official_report"),
    ("Payment Gateway daily transaction limit is 120000 USD in EU region.", "official_report"),
    ("Payment Gateway daily transaction limit is 10000 USD in APAC region.", "unverified_message"),
    ("Support SLA response target is 4 hours for enterprise tier.", "official_report"),
    ("Support SLA response target is 4 hours for enterprise tier.", "chat"),
    ("Release Pipeline deployment freeze is Friday 18:00 UTC in production.", "official_report"),
    ("Release Pipeline deployment freeze is disabled in production.", "unverified_message"),
]
