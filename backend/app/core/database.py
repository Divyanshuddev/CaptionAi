"""Database initialization and connection pooling for Lakebase Postgres (Neon) & SQLite."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from threading import Lock
from typing import Any, Iterator

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.core.config import Settings

SQLITE_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS generation_history (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    filename TEXT NOT NULL,
    thumbnail_data_url TEXT NOT NULL,
    image_metadata_json TEXT NOT NULL,
    image_analysis_json TEXT NOT NULL,
    captions_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_generation_history_created_at
ON generation_history (created_at DESC);
"""

POSTGRES_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS generation_history (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    filename TEXT NOT NULL,
    thumbnail_data_url TEXT NOT NULL,
    image_metadata_json JSONB NOT NULL,
    image_analysis_json JSONB NOT NULL,
    captions_json JSONB NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_generation_history_created_at
ON generation_history (created_at DESC);
"""

_pg_pools: dict[str, ConnectionPool] = {}
_pool_lock = Lock()


def _get_postgres_pool(database_url: str) -> ConnectionPool:
    """Return or initialize a resilient psycopg connection pool for Neon pooled traffic."""
    with _pool_lock:
        pool = _pg_pools.get(database_url)
        if pool is None:
            pool = ConnectionPool(
                conninfo=database_url,
                min_size=1,
                max_size=5,
                max_idle=120,
                max_lifetime=300,
                reconnect_timeout=15,
                check=ConnectionPool.check_connection,
                open=True,
                kwargs={"row_factory": dict_row, "connect_timeout": 15},
            )
            _pg_pools[database_url] = pool
        return pool


def close_db_pools() -> None:
    """Close all open Postgres connection pools cleanly on shutdown."""
    with _pool_lock:
        for pool in _pg_pools.values():
            pool.close()
        _pg_pools.clear()


@contextmanager
def get_db_connection(settings: Settings) -> Iterator[Any]:
    """Yield a pooled Postgres connection or SQLite connection depending on DATABASE_URL."""
    if settings.is_postgres:
        pool = _get_postgres_pool(settings.database_url.strip())
        with pool.connection() as conn:
            yield conn
        return

    db_path = Path(settings.sqlite_path)
    if db_path != Path(":memory:"):
        db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db(settings: Settings) -> None:
    """Create schema tables using direct unpooled Postgres connection or SQLite."""
    if not settings.enable_history:
        return

    if settings.is_postgres:
        # Use direct (unpooled) connection string for schema DDL per Neon best practices.
        with psycopg.connect(
            settings.direct_database_url,
            autocommit=True,
            connect_timeout=15,
        ) as conn:
            with conn.cursor() as cur:
                cur.execute(POSTGRES_SCHEMA_SQL)
        return

    if not settings.sqlite_path:
        return
    with get_db_connection(settings) as conn:
        conn.executescript(SQLITE_SCHEMA_SQL)
        conn.commit()
