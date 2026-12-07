"""Image validation, OpenCV feature extraction, and Pillow optimization."""

import base64
import io
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.exceptions import ImageValidationError
from app.models.schemas import ImageMetadata

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}

MAX_VISION_DIMENSION = 1600
THUMBNAIL_MAX_SIZE = (280, 280)


@dataclass(frozen=True)
class ProcessedImage:
    """Validated and processed image ready for vision AI and history storage."""

    metadata: ImageMetadata
    ai_image_base64: str
    ai_mime_type: str
    thumbnail_data_url: str


def _extract_dominant_colors_cv(rgb_array: np.ndarray, k: int = 4) -> list[str]:
    """Compute dominant hex colors from an RGB numpy image array using OpenCV k-means."""
    resized = cv2.resize(rgb_array, (64, 64), interpolation=cv2.INTER_AREA)
    pixels = resized.reshape((-1, 3)).astype(np.float32)
    unique_count = len(np.unique(pixels, axis=0))
    clusters = max(1, min(k, unique_count))
    if clusters == 1:
        r, g, b = [int(round(v)) for v in pixels[0]]
        return [f"#{r:02X}{g:02X}{b:02X}"]

    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(
        pixels,
        clusters,
        None,
        criteria,
        3,
        cv2.KMEANS_PP_CENTERS,
    )
    counts = np.bincount(labels.flatten())
    ordered_indices = np.argsort(-counts)
    hex_colors: list[str] = []
    for idx in ordered_indices:
        r, g, b = [int(np.clip(round(channel), 0, 255)) for channel in centers[idx]]
        hex_colors.append(f"#{r:02X}{g:02X}{b:02X}")
    return hex_colors


def _classify_brightness_cv(rgb_array: np.ndarray) -> str:
    """Classify overall image brightness using OpenCV luminance."""
    bgr = cv2.cvtColor(rgb_array, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    mean_luminance = float(np.mean(gray))
    if mean_luminance >= 175:
        return "Bright & Airy"
    if mean_luminance <= 80:
        return "Moody & Low-Key"
    return "Balanced"


def validate_and_process_image(
    raw_bytes: bytes,
    *,
    filename: str,
    content_type: str | None,
    max_upload_bytes: int,
) -> ProcessedImage:
    """Validate uploaded bytes and extract visual metadata using Pillow and OpenCV."""
    safe_name = Path(filename or "upload.jpg").name
    ext = Path(safe_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise ImageValidationError(
            "Unsupported file extension. Please upload a JPG, JPEG, PNG, or WEBP image.",
            code="UNSUPPORTED_FORMAT",
        )

    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
        # Allow application/octet-stream only if image decoding succeeds below, reject obvious wrong MIME types.
        if content_type.lower() != "application/octet-stream":
            raise ImageValidationError(
                f"Unsupported media type '{content_type}'. Allowed formats: JPG, JPEG, PNG, WEBP.",
                code="UNSUPPORTED_MEDIA_TYPE",
            )

    if not raw_bytes:
        raise ImageValidationError("Uploaded file is empty.", code="EMPTY_FILE")

    if len(raw_bytes) > max_upload_bytes:
        max_mb = max_upload_bytes // (1024 * 1024)
        raise ImageValidationError(
            f"Image exceeds the maximum allowed size of {max_mb} MB.",
            status_code=413,
            code="FILE_TOO_LARGE",
        )

    # Step 1: Verify structure with Pillow
    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe_img:
            detected_format = (probe_img.format or "").upper()
            probe_img.verify()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ImageValidationError(
            "The uploaded file appears corrupted or is not a valid image.",
            code="CORRUPTED_IMAGE",
        ) from exc

    if detected_format not in ALLOWED_PIL_FORMATS:
        raise ImageValidationError(
            f"Unsupported image format '{detected_format or 'unknown'}'. Allowed formats: JPG, JPEG, PNG, WEBP.",
            code="UNSUPPORTED_FORMAT",
        )

    # Step 2: Verify decode with OpenCV
    np_buffer = np.frombuffer(raw_bytes, dtype=np.uint8)
    cv_img = cv2.imdecode(np_buffer, cv2.IMREAD_COLOR)
    if cv_img is None or cv_img.size == 0:
        raise ImageValidationError(
            "Unable to decode image pixels. The file may be corrupted.",
            code="CORRUPTED_IMAGE",
        )

    # Step 3: Load with Pillow, normalize orientation, convert to RGB for consistent analysis
    try:
        with Image.open(io.BytesIO(raw_bytes)) as loaded:
            oriented = ImageOps.exif_transpose(loaded)
            width, height = oriented.size
            if width <= 0 or height <= 0:
                raise ImageValidationError("Image has invalid dimensions.", code="INVALID_DIMENSIONS")

            if oriented.mode in ("RGBA", "LA", "P"):
                rgba = oriented.convert("RGBA")
                background = Image.new("RGB", rgba.size, (11, 13, 18))
                background.paste(rgba, mask=rgba.split()[3])
                rgb_img = background
            else:
                rgb_img = oriented.convert("RGB")
    except ImageValidationError:
        raise
    except Exception as exc:
        raise ImageValidationError(
            "Failed to process the uploaded image.",
            code="IMAGE_PROCESSING_ERROR",
        ) from exc

    rgb_array = np.array(rgb_img)
    dominant_colors = _extract_dominant_colors_cv(rgb_array)
    brightness = _classify_brightness_cv(rgb_array)

    # Resize a copy for efficient multimodal API payload while preserving detail
    ai_img = rgb_img.copy()
    ai_img.thumbnail((MAX_VISION_DIMENSION, MAX_VISION_DIMENSION), Image.Resampling.LANCZOS)
    ai_buffer = io.BytesIO()
    ai_img.save(ai_buffer, format="JPEG", quality=90, optimize=True)
    ai_b64 = base64.b64encode(ai_buffer.getvalue()).decode("ascii")

    # Create compact thumbnail for SQLite history display
    thumb_img = rgb_img.copy()
    thumb_img.thumbnail(THUMBNAIL_MAX_SIZE, Image.Resampling.LANCZOS)
    thumb_buffer = io.BytesIO()
    thumb_img.save(thumb_buffer, format="JPEG", quality=78, optimize=True)
    thumb_b64 = base64.b64encode(thumb_buffer.getvalue()).decode("ascii")

    metadata = ImageMetadata(
        filename=safe_name,
        format=detected_format,
        width=width,
        height=height,
        size_bytes=len(raw_bytes),
        dominant_colors=dominant_colors,
        brightness=brightness,
    )

    return ProcessedImage(
        metadata=metadata,
        ai_image_base64=ai_b64,
        ai_mime_type="image/jpeg",
        thumbnail_data_url=f"data:image/jpeg;base64,{thumb_b64}",
    )
