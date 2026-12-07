"""Generation history CRUD service backed by Lakebase Postgres (Neon) or SQLite."""

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from app.core.config import Settings
from app.core.database import get_db_connection
from app.models.schemas import (
    CaptionItem,
    HistoryEntry,
    ImageAnalysis,
    ImageMetadata,
)


def _decode_json_field(value: Any) -> Any:
    """Decode JSON text (SQLite) or return pre-parsed JSONB dict/list (Postgres)."""
    if isinstance(value, str):
        return json.loads(value)
    return value


def _format_created_at(value: Any) -> str:
    """Normalize TIMESTAMPTZ datetime (Postgres) or ISO string (SQLite) to ISO-8601."""
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()
    return str(value)


class HistoryService:
    """Persists and retrieves generation history from Postgres (Neon) or SQLite."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @property
    def is_enabled(self) -> bool:
        """Return True when history persistence is enabled and configured."""
        if not self.settings.enable_history:
            return False
        if self.settings.is_postgres:
            return bool(self.settings.database_url.strip())
        return bool(self.settings.sqlite_path)

    def _ph(self) -> str:
        """Return parameter placeholder for the active SQL driver."""
        return "%s" if self.settings.is_postgres else "?"

    def save_entry(
        self,
        *,
        filename: str,
        thumbnail_data_url: str,
        image_metadata: ImageMetadata,
        image_analysis: ImageAnalysis,
        captions: list[CaptionItem],
        provider: str,
        model: str,
    ) -> str | None:
        """Save a generation result and return its unique ID."""
        if not self.is_enabled:
            return None

        entry_id = uuid.uuid4().hex[:12]
        created_at = datetime.now(timezone.utc)
        created_at_val: Any = created_at if self.settings.is_postgres else created_at.isoformat()
        p = self._ph()

        sql = f"""
            INSERT INTO generation_history (
                id, created_at, filename, thumbnail_data_url,
                image_metadata_json, image_analysis_json, captions_json,
                provider, model
            )
            VALUES ({p}, {p}, {p}, {p}, {p}, {p}, {p}, {p}, {p})
        """
        params = (
            entry_id,
            created_at_val,
            filename,
            thumbnail_data_url,
            image_metadata.model_dump_json(),
            image_analysis.model_dump_json(),
            json.dumps([c.model_dump() for c in captions]),
            provider,
            model,
        )

        with get_db_connection(self.settings) as conn:
            conn.execute(sql, params)
            conn.commit()
        return entry_id

    def list_entries(self, limit: int = 30) -> list[HistoryEntry]:
        """Return recent generation history entries ordered newest-first."""
        if not self.is_enabled:
            return []

        p = self._ph()
        sql = f"""
            SELECT id, created_at, filename, thumbnail_data_url,
                   image_metadata_json, image_analysis_json, captions_json,
                   provider, model
            FROM generation_history
            ORDER BY created_at DESC
            LIMIT {p}
        """

        with get_db_connection(self.settings) as conn:
            rows = conn.execute(sql, (limit,)).fetchall()

        entries: list[HistoryEntry] = []
        for row in rows:
            meta_obj = _decode_json_field(row["image_metadata_json"])
            analysis_obj = _decode_json_field(row["image_analysis_json"])
            captions_obj = _decode_json_field(row["captions_json"])

            entries.append(
                HistoryEntry(
                    id=row["id"],
                    created_at=_format_created_at(row["created_at"]),
                    filename=row["filename"],
                    thumbnail_data_url=row["thumbnail_data_url"],
                    image_metadata=ImageMetadata.model_validate(meta_obj),
                    image_analysis=ImageAnalysis.model_validate(analysis_obj),
                    captions=[CaptionItem.model_validate(c) for c in captions_obj],
                    provider=row["provider"],
                    model=row["model"],
                )
            )
        return entries

    def update_captions(self, entry_id: str, updated_captions: list[CaptionItem]) -> bool:
        """Update captions for an existing history entry after regeneration."""
        if not self.is_enabled:
            return False

        p = self._ph()
        select_sql = f"SELECT captions_json FROM generation_history WHERE id = {p}"
        update_sql = f"UPDATE generation_history SET captions_json = {p} WHERE id = {p}"

        with get_db_connection(self.settings) as conn:
            row = conn.execute(select_sql, (entry_id,)).fetchone()
            if row is None:
                return False

            raw_existing = _decode_json_field(row["captions_json"])
            existing = [CaptionItem.model_validate(c) for c in raw_existing]
            if len(updated_captions) == len(existing):
                merged = updated_captions
            else:
                updates_by_style = {item.style: item for item in updated_captions}
                merged = [updates_by_style.get(item.style, item) for item in existing]

            conn.execute(
                update_sql,
                (json.dumps([c.model_dump() for c in merged]), entry_id),
            )
            conn.commit()
        return True

    def delete_entry(self, entry_id: str) -> bool:
        """Delete a generation entry by ID; returns True if a row was removed."""
        if not self.is_enabled:
            return False

        p = self._ph()
        sql = f"DELETE FROM generation_history WHERE id = {p}"
        with get_db_connection(self.settings) as conn:
            cursor = conn.execute(sql, (entry_id,))
            conn.commit()
            return cursor.rowcount > 0
