"""Two-stage AI pipeline: multimodal image understanding + 5-style caption generation."""

import json
import uuid
from typing import Any

from pydantic import ValidationError

from app.core.config import Settings
from app.core.exceptions import AIServiceError
from app.models.schemas import (
    CAPTION_STYLES,
    CaptionItem,
    CaptionStyle,
    ImageAnalysis,
    ImageMetadata,
)
from app.services.ai_provider import AIProviderClient

VISION_SYSTEM_PROMPT = """You are an expert computer vision analyst for social media content creation.
Analyze ONLY what is genuinely visible in the image. Never fabricate details, identities, locations, brands, or assumptions not supported by the visual evidence.
Return ONLY a valid JSON object matching the requested schema."""

CAPTION_SYSTEM_PROMPT = """You are an elite social media copywriter and strategist.
Given a factual structured visual analysis of an image, write authentic, engaging social media captions and tightly relevant hashtags grounded strictly in what is visible in the image.
Never invent unsupported facts, locations, or claims. Never repeat captions.
Return ONLY a valid JSON object matching the requested schema."""

STYLE_DESCRIPTIONS: dict[CaptionStyle, str] = {
    "Aesthetic": "Creative, poetic, atmospheric, and visually evocative.",
    "Inspirational": "Motivational, uplifting, and meaningful.",
    "Short & Catchy": "Punchy, brief, memorable, and scroll-stopping.",
    "Emotional": "Warm, expressive, heartfelt, and relatable.",
    "Professional / Trending": "Polished, modern social-media-savvy, and engaging.",
}


def _build_vision_prompt(metadata: ImageMetadata) -> str:
    color_hint = ", ".join(metadata.dominant_colors) if metadata.dominant_colors else "N/A"
    return (
        "Inspect this uploaded image carefully and return a JSON object with these exact keys:\n"
        "- description: string (2-3 clear sentences describing the scene accurately)\n"
        "- main_subject: string (concise primary focus of the image)\n"
        "- objects: array of strings (visible objects and subjects, 3-10 items)\n"
        "- people_and_animals: array of strings (visible people/animals, or empty array [] if none)\n"
        "- scene: string (concise scene category, e.g., 'Coastal sunset', 'Modern cafe workspace')\n"
        "- activities: array of strings (visible actions or activities, or ['Still scene'] if static)\n"
        "- mood: string (overall mood and atmosphere, e.g., 'Peaceful & Warm')\n"
        "- colors: array of strings (descriptive colors visible in the image, 3-6 items)\n"
        "- visual_characteristics: string (lighting, framing, texture, composition details)\n"
        "- context: string (overall visual context without guessing unverified facts)\n\n"
        f"Image technical hints (OpenCV): dimensions={metadata.width}x{metadata.height}, "
        f"brightness={metadata.brightness}, dominant_hex_colors=[{color_hint}]."
    )


def _build_captions_prompt(
    analysis: ImageAnalysis,
    *,
    styles: tuple[CaptionStyle, ...],
    exclude_captions: list[str] | None = None,
    variation_token: str | None = None,
) -> str:
    style_lines = "\n".join(f"- {style}: {STYLE_DESCRIPTIONS[style]}" for style in styles)
    exclude_block = ""
    if exclude_captions:
        trimmed = [c.strip() for c in exclude_captions if c.strip()][:10]
        if trimmed:
            exclude_block = (
                "\nDo NOT reuse or closely paraphrase these previous captions:\n"
                + "\n".join(f"- {c}" for c in trimmed)
                + "\n"
            )

    variation_note = f"\nVariation seed for fresh phrasing: {variation_token}\n" if variation_token else ""

    return (
        "Using ONLY the verified visual analysis below, generate social media captions.\n\n"
        f"Visual Analysis JSON:\n{analysis.model_dump_json(indent=2)}\n\n"
        f"Generate EXACTLY {len(styles)} caption object(s) in the JSON key \"captions\", "
        "in this exact style order:\n"
        f"{style_lines}\n\n"
        "Requirements for EVERY caption object:\n"
        "1. \"style\": must match one of the exact requested style names above.\n"
        "2. \"caption\": 1 to 3 sentences (Short & Catchy can be 1 crisp sentence), unique, natural emojis where appropriate, strictly grounded in the image.\n"
        "3. \"hashtags\": array of 5 to 10 relevant hashtags (each starting with '#', no spaces, directly related to the actual image content).\n"
        f"{exclude_block}{variation_note}"
        "Return JSON in this format: {\"captions\": [{\"style\": \"...\", \"caption\": \"...\", \"hashtags\": [\"#Tag1\", ...]}]}"
    )


def _coerce_caption_items(
    raw_payload: dict[str, Any],
    expected_styles: tuple[CaptionStyle, ...],
) -> list[CaptionItem]:
    """Validate and align AI-generated captions to the exact requested styles."""
    raw_list = raw_payload.get("captions")
    if not isinstance(raw_list, list):
        raise AIServiceError(
            "AI caption generator returned an invalid structure (missing 'captions' list).",
            code="AI_INVALID_RESPONSE",
        )

    by_style: dict[str, CaptionItem] = {}
    fallback_items: list[CaptionItem] = []

    for entry in raw_list:
        if not isinstance(entry, dict):
            continue
        style_raw = str(entry.get("style") or "").strip()
        matched_style = next(
            (s for s in expected_styles if s.lower() == style_raw.lower()),
            None,
        )
        if matched_style is None and len(expected_styles) == 1:
            matched_style = expected_styles[0]

        if matched_style is None:
            continue

        candidate = {
            "style": matched_style,
            "caption": entry.get("caption", ""),
            "hashtags": entry.get("hashtags", []),
        }
        try:
            item = CaptionItem.model_validate(candidate)
        except ValidationError:
            continue

        if matched_style not in by_style:
            by_style[matched_style] = item
        fallback_items.append(item)

    ordered: list[CaptionItem] = []
    seen_captions: set[str] = set()
    for style in expected_styles:
        item = by_style.get(style)
        if item is None:
            raise AIServiceError(
                f"AI response was missing a valid '{style}' caption with 5-10 hashtags. Please try again.",
                code="AI_INCOMPLETE_CAPTIONS",
            )
        norm_caption = item.caption.strip().lower()
        if norm_caption in seen_captions:
            raise AIServiceError(
                "AI generated duplicate captions. Please try again.",
                code="AI_DUPLICATE_CAPTIONS",
            )
        seen_captions.add(norm_caption)
        ordered.append(item)

    return ordered


class CaptionPipeline:
    """Coordinates multimodal image analysis and styled caption generation."""

    def __init__(self, settings: Settings, ai_client: AIProviderClient) -> None:
        self.settings = settings
        self.ai_client = ai_client

    async def analyze_image(
        self,
        *,
        image_base64: str,
        image_mime_type: str,
        metadata: ImageMetadata,
    ) -> ImageAnalysis:
        """Stage 1: Use the multimodal vision model to understand the image."""
        raw = await self.ai_client.generate_json(
            system_prompt=VISION_SYSTEM_PROMPT,
            user_prompt=_build_vision_prompt(metadata),
            model=self.settings.resolved_vision_model,
            image_base64=image_base64,
            image_mime_type=image_mime_type,
            temperature=0.2,
        )
        try:
            return ImageAnalysis.model_validate(raw)
        except ValidationError as exc:
            raise AIServiceError(
                "Vision model returned incomplete image analysis fields. Please try again.",
                code="AI_INVALID_ANALYSIS",
                details={"validation_errors": str(exc)},
            ) from exc

    async def generate_captions(
        self,
        analysis: ImageAnalysis,
        *,
        style: CaptionStyle | None = None,
        exclude_captions: list[str] | None = None,
    ) -> list[CaptionItem]:
        """Stage 2: Generate all 5 unique styled captions or regenerate a single style."""
        target_styles: tuple[CaptionStyle, ...] = (style,) if style else CAPTION_STYLES
        variation_token = uuid.uuid4().hex[:8] if exclude_captions else None
        raw = await self.ai_client.generate_json(
            system_prompt=CAPTION_SYSTEM_PROMPT,
            user_prompt=_build_captions_prompt(
                analysis,
                styles=target_styles,
                exclude_captions=exclude_captions,
                variation_token=variation_token,
            ),
            model=self.settings.resolved_caption_model,
            temperature=0.85 if exclude_captions else 0.75,
        )
        return _coerce_caption_items(raw, target_styles)
