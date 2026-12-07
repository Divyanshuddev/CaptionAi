"""Pydantic schemas for image analysis, caption generation, health, and history."""

from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

CaptionStyle = Literal[
    "Aesthetic",
    "Inspirational",
    "Short & Catchy",
    "Emotional",
    "Professional / Trending",
]

CAPTION_STYLES: tuple[CaptionStyle, ...] = (
    "Aesthetic",
    "Inspirational",
    "Short & Catchy",
    "Emotional",
    "Professional / Trending",
)


def normalize_hashtag(raw: str) -> str:
    """Normalize a hashtag string so it starts with '#' and contains no spaces."""
    cleaned = "".join(ch for ch in raw.strip() if not ch.isspace())
    if not cleaned:
        return ""
    if not cleaned.startswith("#"):
        cleaned = f"#{cleaned}"
    return cleaned


class ImageMetadata(BaseModel):
    """Technical metadata extracted via Pillow and OpenCV."""

    filename: str
    format: str
    width: int
    height: int
    size_bytes: int
    dominant_colors: list[str] = Field(default_factory=list)
    brightness: str = "Balanced"


class ImageAnalysis(BaseModel):
    """Structured multimodal understanding of the uploaded image."""

    description: str = Field(..., min_length=1)
    main_subject: str = Field(..., min_length=1)
    objects: list[str] = Field(default_factory=list)
    people_and_animals: list[str] = Field(default_factory=list)
    scene: str = Field(..., min_length=1)
    activities: list[str] = Field(default_factory=list)
    mood: str = Field(..., min_length=1)
    colors: list[str] = Field(default_factory=list)
    visual_characteristics: str = Field(default="")
    context: str = Field(default="")


class CaptionItem(BaseModel):
    """A single styled social media caption with 5–10 relevant hashtags."""

    style: CaptionStyle
    caption: str = Field(..., min_length=3)
    hashtags: list[str] = Field(..., min_length=5, max_length=10)

    @field_validator("caption")
    @classmethod
    def clean_caption(cls, value: str) -> str:
        """Trim surrounding whitespace from generated caption."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Caption cannot be empty.")
        return cleaned

    @field_validator("hashtags")
    @classmethod
    def validate_hashtags(cls, values: list[str]) -> list[str]:
        """Ensure unique hashtags formatted as #Tag and within 5-10 items."""
        seen: set[str] = set()
        normalized: list[str] = []
        for item in values:
            tag = normalize_hashtag(item)
            if len(tag) > 1 and tag.lower() not in seen:
                seen.add(tag.lower())
                normalized.append(tag)
        if len(normalized) < 5:
            raise ValueError("Each caption must include at least 5 unique hashtags.")
        return normalized[:10]


class AnalyzeResponse(BaseModel):
    """Response payload for POST /api/analyze."""

    success: bool = True
    history_id: str | None = None
    image_metadata: ImageMetadata
    image_analysis: ImageAnalysis
    captions: list[CaptionItem] = Field(..., min_length=5, max_length=5)
    provider: str
    model: str


class RegenerateRequest(BaseModel):
    """Request payload for regenerating all 5 captions or a single caption style."""

    image_analysis: ImageAnalysis
    style: CaptionStyle | None = None
    exclude_captions: list[str] = Field(default_factory=list)
    history_id: str | None = None


class RegenerateResponse(BaseModel):
    """Response payload for POST /api/regenerate."""

    success: bool = True
    captions: list[CaptionItem] = Field(..., min_length=1, max_length=5)
    provider: str
    model: str


class HistoryEntry(BaseModel):
    """Stored generation record returned by GET /api/history."""

    id: str
    created_at: str
    filename: str
    thumbnail_data_url: str
    image_metadata: ImageMetadata
    image_analysis: ImageAnalysis
    captions: list[CaptionItem]
    provider: str
    model: str


class HistoryListResponse(BaseModel):
    """Response payload for GET /api/history."""

    success: bool = True
    enabled: bool = True
    items: list[HistoryEntry] = Field(default_factory=list)


class DeleteHistoryResponse(BaseModel):
    """Response payload for DELETE /api/history/{id}."""

    success: bool = True
    deleted_id: str


class HealthResponse(BaseModel):
    """Response payload for GET /api/health."""

    status: str = "ok"
    app: str
    version: str
    ai_configured: bool
    ai_provider: str
    ai_model: str
    caption_model: str
    history_enabled: bool
    database_backend: str = "sqlite"
    neon_branch: str | None = None
    max_upload_size_mb: int


class ErrorDetail(BaseModel):
    """Structured error object."""

    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class ErrorResponse(BaseModel):
    """Standard error envelope."""

    success: bool = False
    error: ErrorDetail
