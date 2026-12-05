"""
Persistent SQLite caching layer (WAL mode) to minimize Gemini API calls and billing costs.
Stores four TTL-bounded tables plus persistent usage metrics:
  - identify_cache: Stage 1 product identification & candidate lists
  - search_cache:   Stage 2 grounded multi-retailer results (keyed by product + destination, currency-agnostic)
  - fx_cache:       Cached USD exchange rates
  - image_cache:    Verified real retailer product photo URLs
"""

from __future__ import annotations

import json
import sqlite3
import time
from contextlib import contextmanager
from typing import Any, Optional

from config import DB_PATH


def init_db() -> None:
    with _connect() as conn:
        conn.executescript(
            """
            PRAGMA journal_mode=WAL;

            CREATE TABLE IF NOT EXISTS identify_cache (
                cache_key TEXT PRIMARY KEY,
                response_json TEXT NOT NULL,
                created_at REAL NOT NULL,
                expires_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS search_cache (
                cache_key TEXT PRIMARY KEY,
                product_name TEXT NOT NULL,
                destination TEXT NOT NULL,
                response_json TEXT NOT NULL,
                created_at REAL NOT NULL,
                expires_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS fx_cache (
                cache_key TEXT PRIMARY KEY,
                rates_json TEXT NOT NULL,
                created_at REAL NOT NULL,
                expires_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS image_cache (
                cache_key TEXT PRIMARY KEY,
                image_url TEXT NOT NULL,
                image_source TEXT NOT NULL,
                created_at REAL NOT NULL,
                expires_at REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS cache_metrics (
                metric_key TEXT PRIMARY KEY,
                count INTEGER NOT NULL DEFAULT 0
            );
            """
        )


@contextmanager
def _connect():
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def increment_metric(metric_key: str, delta: int = 1) -> None:
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO cache_metrics (metric_key, count)
            VALUES (?, ?)
            ON CONFLICT(metric_key) DO UPDATE SET count = count + excluded.count
            """,
            (metric_key, delta),
        )


def get_identify_cache(cache_key: str) -> Optional[dict[str, Any]]:
    now = time.time()
    with _connect() as conn:
        row = conn.execute(
            "SELECT response_json, expires_at FROM identify_cache WHERE cache_key = ?",
            (cache_key,),
        ).fetchone()
        if not row:
            return None
        if row["expires_at"] < now:
            conn.execute("DELETE FROM identify_cache WHERE cache_key = ?", (cache_key,))
            return None
        return json.loads(row["response_json"])


def set_identify_cache(cache_key: str, payload: dict[str, Any], ttl_seconds: int) -> None:
    now = time.time()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO identify_cache (cache_key, response_json, created_at, expires_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
                response_json = excluded.response_json,
                created_at = excluded.created_at,
                expires_at = excluded.expires_at
            """,
            (cache_key, json.dumps(payload), now, now + ttl_seconds),
        )


def get_search_cache(cache_key: str) -> Optional[dict[str, Any]]:
    now = time.time()
    with _connect() as conn:
        row = conn.execute(
            "SELECT response_json, expires_at FROM search_cache WHERE cache_key = ?",
            (cache_key,),
        ).fetchone()
        if not row:
            return None
        if row["expires_at"] < now:
            conn.execute("DELETE FROM search_cache WHERE cache_key = ?", (cache_key,))
            return None
        return json.loads(row["response_json"])


def set_search_cache(
    cache_key: str,
    product_name: str,
    destination: str,
    payload: dict[str, Any],
    ttl_seconds: int,
) -> None:
    now = time.time()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO search_cache (cache_key, product_name, destination, response_json, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
                product_name = excluded.product_name,
                destination = excluded.destination,
                response_json = excluded.response_json,
                created_at = excluded.created_at,
                expires_at = excluded.expires_at
            """,
            (cache_key, product_name, destination, json.dumps(payload), now, now + ttl_seconds),
        )


def get_fx_cache(cache_key: str = "usd_rates") -> Optional[dict[str, float]]:
    now = time.time()
    with _connect() as conn:
        row = conn.execute(
            "SELECT rates_json, expires_at FROM fx_cache WHERE cache_key = ?",
            (cache_key,),
        ).fetchone()
        if not row or row["expires_at"] < now:
            return None
        return json.loads(row["rates_json"])


def set_fx_cache(rates: dict[str, float], ttl_seconds: int, cache_key: str = "usd_rates") -> None:
    now = time.time()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO fx_cache (cache_key, rates_json, created_at, expires_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
                rates_json = excluded.rates_json,
                created_at = excluded.created_at,
                expires_at = excluded.expires_at
            """,
            (cache_key, json.dumps(rates), now, now + ttl_seconds),
        )


def get_image_cache(cache_key: str) -> Optional[dict[str, str]]:
    now = time.time()
    with _connect() as conn:
        row = conn.execute(
            "SELECT image_url, image_source, expires_at FROM image_cache WHERE cache_key = ?",
            (cache_key,),
        ).fetchone()
        if not row or row["expires_at"] < now:
            return None
        return {"imageUrl": row["image_url"], "imageSource": row["image_source"]}


def set_image_cache(cache_key: str, image_url: str, image_source: str, ttl_seconds: int) -> None:
    now = time.time()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO image_cache (cache_key, image_url, image_source, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
                image_url = excluded.image_url,
                image_source = excluded.image_source,
                created_at = excluded.created_at,
                expires_at = excluded.expires_at
            """,
            (cache_key, image_url, image_source, now, now + ttl_seconds),
        )


def get_cache_stats() -> dict[str, Any]:
    now = time.time()
    with _connect() as conn:
        identify_entries = conn.execute(
            "SELECT COUNT(*) FROM identify_cache WHERE expires_at >= ?", (now,)
        ).fetchone()[0]
        search_entries = conn.execute(
            "SELECT COUNT(*) FROM search_cache WHERE expires_at >= ?", (now,)
        ).fetchone()[0]
        image_entries = conn.execute(
            "SELECT COUNT(*) FROM image_cache WHERE expires_at >= ?", (now,)
        ).fetchone()[0]
        metrics = {
            row["metric_key"]: row["count"]
            for row in conn.execute("SELECT metric_key, count FROM cache_metrics").fetchall()
        }

    return {
        "identifyEntries": identify_entries,
        "searchEntries": search_entries,
        "imageEntries": image_entries,
        "identifyHits": metrics.get("identify_hits", 0),
        "searchHits": metrics.get("search_hits", 0),
        "geminiCallsMade": metrics.get("gemini_calls_made", 0),
        "geminiCallsSaved": metrics.get("gemini_calls_saved", 0),
    }


def clear_ungrounded_search_cache() -> int:
    """Remove cached searches that were generated via offline fallback so live results take over."""
    with _connect() as conn:
        cur = conn.execute(
            """
            DELETE FROM search_cache
            WHERE response_json LIKE '%gemini-standard-quota-fallback%'
               OR response_json LIKE '%ungrounded%'
            """
        )
        return cur.rowcount or 0


def clear_all_caches() -> dict[str, str]:
    with _connect() as conn:
        conn.executescript(
            """
            DELETE FROM identify_cache;
            DELETE FROM search_cache;
            DELETE FROM fx_cache;
            DELETE FROM image_cache;
            DELETE FROM cache_metrics;
            """
        )
    return {"status": "cleared"}
