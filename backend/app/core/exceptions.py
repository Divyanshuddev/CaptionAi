"""Custom domain exceptions with structured HTTP status codes."""

from typing import Any


class AppError(Exception):
    """Base application exception rendered into structured JSON error responses."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 400,
        code: str = "BAD_REQUEST",
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details or {}


class ImageValidationError(AppError):
    """Raised when an uploaded file fails type, size, or integrity checks."""

    def __init__(self, message: str, *, status_code: int = 400, code: str = "INVALID_IMAGE") -> None:
        super().__init__(message, status_code=status_code, code=code)


class AIConfigurationError(AppError):
    """Raised when AI provider credentials or configuration are missing or invalid."""

    def __init__(self, message: str, *, details: dict[str, Any] | None = None) -> None:
        super().__init__(
            message,
            status_code=503,
            code="AI_NOT_CONFIGURED",
            details=details,
        )


class AIServiceError(AppError):
    """Raised when the upstream AI provider returns an error or invalid payload."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 502,
        code: str = "AI_SERVICE_ERROR",
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(
            message,
            status_code=status_code,
            code=code,
            details=details,
        )
