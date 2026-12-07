"""Configurable multimodal & LLM provider client (Gemini, OpenAI, Anthropic, OpenAI-compatible)."""

import json
import re
from typing import Any, Protocol

import httpx

from app.core.config import Settings
from app.core.exceptions import AIConfigurationError, AIServiceError


class AIProviderClient(Protocol):
    """Protocol for multimodal vision + text generation clients."""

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
        """Call the configured AI model and return parsed JSON."""


def extract_json_object(raw_text: str) -> dict[str, Any]:
    """Extract and parse a JSON object from raw LLM text output."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
        cleaned = cleaned.strip()

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            parsed = json.loads(cleaned[start : end + 1])
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError as exc:
            raise AIServiceError(
                "AI returned malformed JSON output. Please try again.",
                code="AI_INVALID_RESPONSE",
            ) from exc

    raise AIServiceError(
        "AI response did not contain a valid JSON object. Please try again.",
        code="AI_INVALID_RESPONSE",
    )


class HttpAIProviderClient:
    """HTTP-based AI client supporting Gemini, OpenAI, Anthropic, and OpenAI-compatible endpoints."""

    def __init__(self, settings: Settings, http_client: httpx.AsyncClient | None = None) -> None:
        self.settings = settings
        self._external_client = http_client

    def ensure_configured(self) -> None:
        """Raise AIConfigurationError with actionable setup guidance if credentials are missing."""
        provider = self.settings.normalized_provider
        supported = {"gemini", "openrouter", "openai", "anthropic", "openai_compatible"}
        if provider not in supported:
            raise AIConfigurationError(
                f"Unsupported AI_PROVIDER '{self.settings.ai_provider}'. "
                "Choose one of: gemini, openrouter, openai, anthropic, openai_compatible.",
                details={"ai_provider": self.settings.ai_provider},
            )

        if provider == "openai_compatible" and not self.settings.ai_base_url.strip():
            raise AIConfigurationError(
                "AI_BASE_URL is required when AI_PROVIDER=openai_compatible. "
                "Set AI_BASE_URL and AI_API_KEY in backend/.env and restart the backend.",
                details={"ai_provider": provider},
            )

        if not self.settings.is_ai_configured:
            raise AIConfigurationError(
                f"AI API key is not configured for provider '{provider}'. "
                "Add AI_API_KEY to backend/.env (see backend/.env.example) and restart the backend.",
                details={"ai_provider": provider, "ai_model": self.settings.resolved_vision_model},
            )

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
        """Dispatch request to the configured provider and return parsed JSON."""
        self.ensure_configured()
        provider = self.settings.normalized_provider

        if self._external_client is not None:
            return await self._dispatch(
                self._external_client,
                provider=provider,
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                model=model,
                image_base64=image_base64,
                image_mime_type=image_mime_type,
                temperature=temperature,
            )

        timeout = httpx.Timeout(self.settings.ai_timeout_seconds)
        async with httpx.AsyncClient(timeout=timeout) as client:
            return await self._dispatch(
                client,
                provider=provider,
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                model=model,
                image_base64=image_base64,
                image_mime_type=image_mime_type,
                temperature=temperature,
            )

    async def _dispatch(
        self,
        client: httpx.AsyncClient,
        *,
        provider: str,
        system_prompt: str,
        user_prompt: str,
        model: str,
        image_base64: str | None,
        image_mime_type: str | None,
        temperature: float,
    ) -> dict[str, Any]:
        try:
            if provider == "gemini":
                raw_text = await self._call_gemini(
                    client,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    model=model,
                    image_base64=image_base64,
                    image_mime_type=image_mime_type,
                    temperature=temperature,
                )
            elif provider in ("openrouter", "openai", "openai_compatible"):
                raw_text = await self._call_openai_compatible(
                    client,
                    provider=provider,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    model=model,
                    image_base64=image_base64,
                    image_mime_type=image_mime_type,
                    temperature=temperature,
                )
            elif provider == "anthropic":
                raw_text = await self._call_anthropic(
                    client,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                    model=model,
                    image_base64=image_base64,
                    image_mime_type=image_mime_type,
                    temperature=temperature,
                )
            else:
                raise AIConfigurationError(f"Unsupported AI_PROVIDER '{provider}'.")
        except (AIConfigurationError, AIServiceError):
            raise
        except httpx.TimeoutException as exc:
            raise AIServiceError(
                "The AI service timed out while processing the request. Please try again.",
                status_code=504,
                code="AI_TIMEOUT",
            ) from exc
        except httpx.RequestError as exc:
            raise AIServiceError(
                f"Unable to reach the configured AI provider ({provider}). Check network connectivity and AI_BASE_URL.",
                status_code=502,
                code="AI_CONNECTION_ERROR",
            ) from exc

        return extract_json_object(raw_text)

    def _raise_for_upstream_error(self, response: httpx.Response, provider: str) -> None:
        """Translate provider HTTP errors into clear domain errors."""
        if response.is_success:
            return

        detail_msg = ""
        try:
            payload = response.json()
            if isinstance(payload, dict):
                err = payload.get("error")
                if isinstance(err, dict):
                    detail_msg = str(err.get("message") or "")
                elif isinstance(err, str):
                    detail_msg = err
                elif "message" in payload:
                    detail_msg = str(payload["message"])
        except Exception:
            detail_msg = response.text[:300]

        if response.status_code in (401, 403):
            raise AIConfigurationError(
                f"Authentication failed for {provider}. Verify AI_API_KEY in backend/.env.",
                details={"provider": provider, "upstream_status": response.status_code},
            )
        if response.status_code == 429:
            raise AIServiceError(
                f"Rate limit or quota exceeded on {provider}. {detail_msg}".strip(),
                status_code=429,
                code="AI_RATE_LIMITED",
            )

        raise AIServiceError(
            f"AI provider ({provider}) returned an error ({response.status_code}): "
            f"{detail_msg or 'Unexpected upstream failure.'}",
            status_code=502,
            code="AI_UPSTREAM_ERROR",
        )

    async def _call_gemini(
        self,
        client: httpx.AsyncClient,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str,
        image_base64: str | None,
        image_mime_type: str | None,
        temperature: float,
    ) -> str:
        base_url = self.settings.ai_base_url.strip().rstrip("/") or "https://generativelanguage.googleapis.com"
        url = f"{base_url}/v1beta/models/{model}:generateContent"

        parts: list[dict[str, Any]] = [{"text": user_prompt}]
        if image_base64 and image_mime_type:
            parts.append(
                {
                    "inline_data": {
                        "mime_type": image_mime_type,
                        "data": image_base64,
                    }
                }
            )

        body = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {
                "temperature": temperature,
                "responseMimeType": "application/json",
            },
        }
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self.settings.ai_api_key.strip(),
        }
        response = await client.post(url, json=body, headers=headers)
        self._raise_for_upstream_error(response, "gemini")

        data = response.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise AIServiceError("Gemini returned no candidates for this image.", code="AI_EMPTY_RESPONSE")
        content_parts = candidates[0].get("content", {}).get("parts", [])
        text = "".join(part.get("text", "") for part in content_parts if isinstance(part, dict))
        if not text.strip():
            raise AIServiceError("Gemini returned an empty response.", code="AI_EMPTY_RESPONSE")
        return text

    async def _call_openai_compatible(
        self,
        client: httpx.AsyncClient,
        *,
        provider: str,
        system_prompt: str,
        user_prompt: str,
        model: str,
        image_base64: str | None,
        image_mime_type: str | None,
        temperature: float,
    ) -> str:
        if provider == "openrouter":
            base_url = self.settings.ai_base_url.strip().rstrip("/") or "https://openrouter.ai/api/v1"
        elif provider == "openai_compatible":
            base_url = self.settings.ai_base_url.strip().rstrip("/")
        else:
            base_url = self.settings.ai_base_url.strip().rstrip("/") or "https://api.openai.com/v1"
        url = f"{base_url}/chat/completions"

        if image_base64 and image_mime_type:
            user_content: Any = [
                {"type": "text", "text": user_prompt},
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:{image_mime_type};base64,{image_base64}"},
                },
            ]
        else:
            user_content = user_prompt

        body: dict[str, Any] = {
            "model": model,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content},
            ],
        }
        if provider == "openai":
            body["response_format"] = {"type": "json_object"}

        headers = {"Content-Type": "application/json"}
        if provider == "openrouter":
            headers["HTTP-Referer"] = self.settings.resolved_app_url
            headers["X-Title"] = "CaptionAI"
        if self.settings.ai_api_key.strip():
            headers["Authorization"] = f"Bearer {self.settings.ai_api_key.strip()}"

        response = await client.post(url, json=body, headers=headers)
        self._raise_for_upstream_error(response, provider)

        data = response.json()
        choices = data.get("choices") or []
        if not choices:
            raise AIServiceError(f"{provider} returned no completion choices.", code="AI_EMPTY_RESPONSE")
        content = choices[0].get("message", {}).get("content", "")
        if isinstance(content, list):
            content = "".join(
                item.get("text", "") for item in content if isinstance(item, dict)
            )
        if not str(content).strip():
            raise AIServiceError(f"{provider} returned an empty response.", code="AI_EMPTY_RESPONSE")
        return str(content)

    async def _call_anthropic(
        self,
        client: httpx.AsyncClient,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str,
        image_base64: str | None,
        image_mime_type: str | None,
        temperature: float,
    ) -> str:
        base_url = self.settings.ai_base_url.strip().rstrip("/") or "https://api.anthropic.com"
        url = f"{base_url}/v1/messages"

        content: list[dict[str, Any]] = []
        if image_base64 and image_mime_type:
            content.append(
                {
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": image_mime_type,
                        "data": image_base64,
                    },
                }
            )
        content.append({"type": "text", "text": user_prompt})

        body = {
            "model": model,
            "max_tokens": 1800,
            "temperature": temperature,
            "system": system_prompt,
            "messages": [{"role": "user", "content": content}],
        }
        headers = {
            "Content-Type": "application/json",
            "x-api-key": self.settings.ai_api_key.strip(),
            "anthropic-version": "2023-06-01",
        }
        response = await client.post(url, json=body, headers=headers)
        self._raise_for_upstream_error(response, "anthropic")

        data = response.json()
        blocks = data.get("content") or []
        text = "".join(
            block.get("text", "")
            for block in blocks
            if isinstance(block, dict) and block.get("type") == "text"
        )
        if not text.strip():
            raise AIServiceError("Anthropic returned an empty response.", code="AI_EMPTY_RESPONSE")
        return text
