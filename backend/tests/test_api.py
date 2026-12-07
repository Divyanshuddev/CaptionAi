"""Integration and unit tests for CaptionAI backend."""

import io
import json
from pathlib import Path
from typing import Any

import httpx
from fastapi.testclient import TestClient
from PIL import Image

from app.api.routes import get_ai_client
from app.core.config import Settings, get_settings
from app.core.database import init_db
from app.main import create_app
from app.services.ai_provider import HttpAIProviderClient


def _make_png_bytes(width: int = 120, height: int = 80, color: tuple[int, int, int] = (240, 120, 40)) -> bytes:
    """Create a valid in-memory PNG image for tests."""
    buf = io.BytesIO()
    img = Image.new("RGB", (width, height), color)
    img.save(buf, format="PNG")
    return buf.getvalue()


class FakeAIProviderClient:
    """Deterministic fake AI client used exclusively in automated tests."""

    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []

    async def generate_json(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str,
        image_base64: str | None = None,
        image_mime_type: str | None = None,
        temperature: float = 0.7,
    ) -> dict[str, Any]:
        self.calls.append(
            {
                "has_image": image_base64 is not None,
                "model": model,
                "temperature": temperature,
                "user_prompt": user_prompt,
            }
        )
        if image_base64 is not None:
            return {
                "description": "A warm golden sunset glowing over calm ocean waves near a quiet sandy shore.",
                "main_subject": "Ocean sunset",
                "objects": ["Ocean", "Sun", "Waves", "Shoreline"],
                "people_and_animals": [],
                "scene": "Beach sunset",
                "activities": ["Sunset reflection on water"],
                "mood": "Peaceful & Warm",
                "colors": ["Amber", "Deep Navy", "Coral"],
                "visual_characteristics": "Warm golden-hour backlighting with soft horizon reflections.",
                "context": "Calm coastal evening at dusk.",
            }

        # Single-style regeneration check
        if "Generate EXACTLY 1 caption object(s)" in user_prompt:
            return {
                "captions": [
                    {
                        "style": "Aesthetic",
                        "caption": "Salt air, amber horizons, and the quiet poetry of dusk. ✨",
                        "hashtags": [
                            "#AmberSkies",
                            "#CoastalCalm",
                            "#SunsetGlow",
                            "#OceanVibes",
                            "#GoldenHour",
                            "#DuskMagic",
                        ],
                    }
                ]
            }

        return {
            "captions": [
                {
                    "style": "Aesthetic",
                    "caption": "Collecting moments beneath amber skies while the tide exhales slowly. ✨",
                    "hashtags": [
                        "#Sunset",
                        "#GoldenHour",
                        "#BeachVibes",
                        "#CoastalAesthetic",
                        "#OceanGlow",
                        "#Dusk",
                    ],
                },
                {
                    "style": "Inspirational",
                    "caption": "Every setting sun reminds us that endings can still paint the horizon in gold. 🌅",
                    "hashtags": [
                        "#SunsetReflections",
                        "#KeepGrowing",
                        "#GoldenMindset",
                        "#OceanCalm",
                        "#DailyInspiration",
                    ],
                },
                {
                    "style": "Short & Catchy",
                    "caption": "Chasing golden light by the tide. 🌊☀️",
                    "hashtags": [
                        "#GoldenHour",
                        "#OceanAir",
                        "#SunsetChaser",
                        "#BeachLife",
                        "#Shoreline",
                    ],
                },
                {
                    "style": "Emotional",
                    "caption": "There is a quiet kind of peace that only the ocean at dusk knows how to give. 💛",
                    "hashtags": [
                        "#PeacefulMoments",
                        "#OceanTherapy",
                        "#Heartfelt",
                        "#EveningCalm",
                        "#SeaBreeze",
                    ],
                },
                {
                    "style": "Professional / Trending",
                    "caption": "Golden hour lighting meets calm coastal textures — nature never misses a frame. 📸",
                    "hashtags": [
                        "#LandscapePhotography",
                        "#CoastalView",
                        "#SunsetColors",
                        "#VisualStorytelling",
                        "#NatureFrames",
                    ],
                },
            ]
        }


def _build_test_client(tmp_path: Path, *, api_key: str = "", max_upload_mb: int = 10) -> TestClient:
    db_file = tmp_path / "test_caption_ai.db"
    test_settings = Settings(
        AI_PROVIDER="gemini",
        AI_API_KEY=api_key,
        AI_MODEL="gemini-2.5-flash",
        DATABASE_URL=f"sqlite:///{db_file}",
        ENABLE_HISTORY=True,
        MAX_UPLOAD_SIZE_MB=max_upload_mb,
    )
    init_db(test_settings)
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: test_settings
    return TestClient(app)


def test_health_reports_unconfigured_without_key(tmp_path: Path) -> None:
    client = _build_test_client(tmp_path, api_key="")
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["ai_configured"] is False
    assert data["ai_provider"] == "gemini"


def test_analyze_rejects_unconfigured_ai_without_fake_results(tmp_path: Path) -> None:
    client = _build_test_client(tmp_path, api_key="")
    png_bytes = _make_png_bytes()
    res = client.post(
        "/api/analyze",
        files={"file": ("sunset.png", png_bytes, "image/png")},
    )
    assert res.status_code == 503
    data = res.json()
    assert data["success"] is False
    assert data["error"]["code"] == "AI_NOT_CONFIGURED"


def test_analyze_validates_file_type_corrupted_and_size(tmp_path: Path) -> None:
    client = _build_test_client(tmp_path, api_key="test-key", max_upload_mb=1)

    bad_ext = client.post(
        "/api/analyze",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert bad_ext.status_code == 400
    assert bad_ext.json()["error"]["code"] == "UNSUPPORTED_FORMAT"

    corrupted = client.post(
        "/api/analyze",
        files={"file": ("broken.jpg", b"not-an-image-at-all", "image/jpeg")},
    )
    assert corrupted.status_code == 400
    assert corrupted.json()["error"]["code"] == "CORRUPTED_IMAGE"

    too_big = client.post(
        "/api/analyze",
        files={"file": ("huge.png", b"0" * (1024 * 1024 + 50), "image/png")},
    )
    assert too_big.status_code == 413
    assert too_big.json()["error"]["code"] == "FILE_TOO_LARGE"


def test_full_analyze_regenerate_and_history_lifecycle(tmp_path: Path) -> None:
    client = _build_test_client(tmp_path, api_key="test-key")
    fake_ai = FakeAIProviderClient()
    client.app.dependency_overrides[get_ai_client] = lambda: fake_ai

    png_bytes = _make_png_bytes(160, 100, (235, 130, 50))
    res = client.post(
        "/api/analyze",
        files={"file": ("coast.png", png_bytes, "image/png")},
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["success"] is True
    assert payload["history_id"]
    assert payload["image_metadata"]["width"] == 160
    assert payload["image_metadata"]["height"] == 100
    assert len(payload["image_metadata"]["dominant_colors"]) >= 1
    assert payload["image_analysis"]["scene"] == "Beach sunset"
    assert len(payload["captions"]) == 5
    assert [c["style"] for c in payload["captions"]] == [
        "Aesthetic",
        "Inspirational",
        "Short & Catchy",
        "Emotional",
        "Professional / Trending",
    ]
    for cap in payload["captions"]:
        assert 5 <= len(cap["hashtags"]) <= 10
        assert all(tag.startswith("#") for tag in cap["hashtags"])

    # Verify history list contains the saved entry
    hist_res = client.get("/api/history")
    assert hist_res.status_code == 200
    hist_data = hist_res.json()
    assert len(hist_data["items"]) == 1
    entry_id = hist_data["items"][0]["id"]
    assert entry_id == payload["history_id"]

    # Verify single-style regeneration updates history too
    regen_res = client.post(
        "/api/regenerate",
        json={
            "image_analysis": payload["image_analysis"],
            "style": "Aesthetic",
            "exclude_captions": [payload["captions"][0]["caption"]],
            "history_id": entry_id,
        },
    )
    assert regen_res.status_code == 200
    regen_data = regen_res.json()
    assert len(regen_data["captions"]) == 1
    assert regen_data["captions"][0]["style"] == "Aesthetic"
    assert "amber horizons" in regen_data["captions"][0]["caption"]

    # Verify delete history entry
    del_res = client.delete(f"/api/history/{entry_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted_id"] == entry_id

    missing_del = client.delete(f"/api/history/{entry_id}")
    assert missing_del.status_code == 404


def test_openrouter_provider_request_and_response(tmp_path: Path) -> None:
    captured_requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append(request)
        body = json.loads(request.content.decode("utf-8"))
        user_content = body["messages"][1]["content"]
        if isinstance(user_content, list):
            payload = {
                "description": "A cozy desk with a laptop and warm coffee mug.",
                "main_subject": "Workspace desk",
                "objects": ["Laptop", "Coffee mug", "Desk"],
                "people_and_animals": [],
                "scene": "Indoor workspace",
                "activities": ["Working"],
                "mood": "Focused & Cozy",
                "colors": ["Warm Brown", "Charcoal"],
                "visual_characteristics": "Soft indoor lamp light",
                "context": "Minimalist desk setup",
            }
        else:
            payload = {
                "captions": [
                    {
                        "style": "Aesthetic",
                        "caption": "Warm light, quiet focus, and coffee beside the keyboard. ✨",
                        "hashtags": ["#DeskSetup", "#CozyVibes", "#MorningCoffee", "#MinimalDesk", "#WorkSpace"],
                    },
                    {
                        "style": "Inspirational",
                        "caption": "Small focused mornings build the biggest breakthroughs. 💡",
                        "hashtags": ["#FocusMode", "#DailyProgress", "#CreatorLife", "#Motivation", "#DeepWork"],
                    },
                    {
                        "style": "Short & Catchy",
                        "caption": "Coffee first, pixels second. ☕💻",
                        "hashtags": ["#CoffeeTime", "#TechSetup", "#WorkFromDesk", "#CodingVibes", "#DailyGrind"],
                    },
                    {
                        "style": "Emotional",
                        "caption": "There is comfort in a quiet corner where ideas feel safe to grow. 🤎",
                        "hashtags": ["#QuietMoments", "#CozyCorner", "#CreativeSpace", "#MindfulWork", "#WarmLight"],
                    },
                    {
                        "style": "Professional / Trending",
                        "caption": "Clean setup, warm lighting, and deep focus for today's sprint. 🚀",
                        "hashtags": ["#WorkspaceGoals", "#Productivity", "#RemoteWork", "#SetupTour", "#DesignLife"],
                    },
                ]
            }
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": json.dumps(payload)}}]},
        )

    transport = httpx.MockTransport(handler)
    db_file = tmp_path / "openrouter_test.db"
    or_settings = Settings(
        AI_PROVIDER="openrouter",
        AI_API_KEY="sk-or-v1-test",
        AI_MODEL="google/gemini-2.5-flash",
        DATABASE_URL=f"sqlite:///{db_file}",
    )
    init_db(or_settings)
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: or_settings
    async_client = httpx.AsyncClient(transport=transport)
    app.dependency_overrides[get_ai_client] = lambda: HttpAIProviderClient(
        or_settings, http_client=async_client
    )

    client = TestClient(app)
    res = client.post(
        "/api/analyze",
        files={"file": ("desk.png", _make_png_bytes(), "image/png")},
    )
    assert res.status_code == 200
    assert res.json()["provider"] == "openrouter"
    assert len(res.json()["captions"]) == 5
    assert len(captured_requests) == 2
    assert str(captured_requests[0].url) == "https://openrouter.ai/api/v1/chat/completions"
    assert captured_requests[0].headers["authorization"] == "Bearer sk-or-v1-test"
    assert captured_requests[0].headers["x-title"] == "CaptionAI"


def test_root_endpoint_and_vercel_cors_headers(tmp_path: Path) -> None:
    db_file = tmp_path / "cors_test.db"
    cors_settings = Settings(
        AI_PROVIDER="openrouter",
        AI_API_KEY="test-key",
        DATABASE_URL=f"sqlite:///{db_file}",
        CORS_ORIGINS="https://caption-ai.vercel.app/",
        CORS_ORIGIN_REGEX=r"https://.*\.vercel\.app",
    )
    assert cors_settings.cors_origin_list == ["https://caption-ai.vercel.app"]
    assert cors_settings.resolved_app_url == "https://caption-ai.vercel.app"

    init_db(cors_settings)
    from app import main as main_mod

    original_get_settings = main_mod.get_settings
    main_mod.get_settings = lambda: cors_settings  # type: ignore[assignment]
    try:
        prod_app = main_mod.create_app()
    finally:
        main_mod.get_settings = original_get_settings

    client = TestClient(prod_app)
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert root_res.json()["health"] == "/api/health"

    preflight = client.options(
        "/api/analyze",
        headers={
            "Origin": "https://caption-ai-preview-123.vercel.app",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert preflight.status_code == 200
    assert (
        preflight.headers.get("access-control-allow-origin")
        == "https://caption-ai-preview-123.vercel.app"
    )
