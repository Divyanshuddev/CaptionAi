"""REST API endpoints for health, image analysis, caption regeneration, and history."""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.models.schemas import (
    AnalyzeResponse,
    DeleteHistoryResponse,
    HealthResponse,
    HistoryListResponse,
    RegenerateRequest,
    RegenerateResponse,
)
from app.services.ai_provider import HttpAIProviderClient
from app.services.caption_pipeline import CaptionPipeline
from app.services.history_service import HistoryService
from app.services.image_processor import validate_and_process_image

router = APIRouter(prefix="/api", tags=["CaptionAI"])


def get_ai_client(settings: Settings = Depends(get_settings)) -> HttpAIProviderClient:
    """Dependency providing the configured AI provider client."""
    return HttpAIProviderClient(settings)


def get_history_service(settings: Settings = Depends(get_settings)) -> HistoryService:
    """Dependency providing SQLite history persistence."""
    return HistoryService(settings)


@router.get("/health", response_model=HealthResponse)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return backend health, AI configuration status, and limits."""
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        version=settings.app_version,
        ai_configured=settings.is_ai_configured,
        ai_provider=settings.normalized_provider,
        ai_model=settings.resolved_vision_model,
        caption_model=settings.resolved_caption_model,
        history_enabled=settings.enable_history,
        database_backend=settings.database_backend,
        neon_branch=settings.neon_branch.strip() or None,
        max_upload_size_mb=settings.max_upload_size_mb,
    )


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_image(
    file: UploadFile = File(...),
    settings: Settings = Depends(get_settings),
    ai_client: HttpAIProviderClient = Depends(get_ai_client),
    history: HistoryService = Depends(get_history_service),
) -> AnalyzeResponse:
    """Validate an uploaded image, analyze it via vision AI, and generate 5 styled captions."""
    raw_bytes = await file.read()
    processed = validate_and_process_image(
        raw_bytes,
        filename=file.filename or "upload.jpg",
        content_type=file.content_type,
        max_upload_bytes=settings.max_upload_bytes,
    )

    pipeline = CaptionPipeline(settings, ai_client)
    image_analysis = await pipeline.analyze_image(
        image_base64=processed.ai_image_base64,
        image_mime_type=processed.ai_mime_type,
        metadata=processed.metadata,
    )
    captions = await pipeline.generate_captions(image_analysis)

    history_id = history.save_entry(
        filename=processed.metadata.filename,
        thumbnail_data_url=processed.thumbnail_data_url,
        image_metadata=processed.metadata,
        image_analysis=image_analysis,
        captions=captions,
        provider=settings.normalized_provider,
        model=settings.resolved_vision_model,
    )

    return AnalyzeResponse(
        success=True,
        history_id=history_id,
        image_metadata=processed.metadata,
        image_analysis=image_analysis,
        captions=captions,
        provider=settings.normalized_provider,
        model=settings.resolved_vision_model,
    )


@router.post("/regenerate", response_model=RegenerateResponse)
async def regenerate_captions(
    payload: RegenerateRequest,
    settings: Settings = Depends(get_settings),
    ai_client: HttpAIProviderClient = Depends(get_ai_client),
    history: HistoryService = Depends(get_history_service),
) -> RegenerateResponse:
    """Regenerate all 5 captions or a single caption style from existing image analysis."""
    pipeline = CaptionPipeline(settings, ai_client)
    captions = await pipeline.generate_captions(
        payload.image_analysis,
        style=payload.style,
        exclude_captions=payload.exclude_captions,
    )

    if payload.history_id:
        history.update_captions(payload.history_id, captions)

    return RegenerateResponse(
        success=True,
        captions=captions,
        provider=settings.normalized_provider,
        model=settings.resolved_caption_model,
    )


@router.get("/history", response_model=HistoryListResponse)
async def get_history(
    history: HistoryService = Depends(get_history_service),
) -> HistoryListResponse:
    """Return previously saved caption generation results."""
    if not history.is_enabled:
        return HistoryListResponse(success=True, enabled=False, items=[])
    return HistoryListResponse(success=True, enabled=True, items=history.list_entries())


@router.delete("/history/{entry_id}", response_model=DeleteHistoryResponse)
async def delete_history_entry(
    entry_id: str,
    history: HistoryService = Depends(get_history_service),
) -> DeleteHistoryResponse:
    """Delete a saved generation record by ID."""
    if not history.is_enabled:
        raise AppError(
            "History storage is currently disabled on this server.",
            status_code=400,
            code="HISTORY_DISABLED",
        )
    deleted = history.delete_entry(entry_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="History entry not found.")
    return DeleteHistoryResponse(success=True, deleted_id=entry_id)
