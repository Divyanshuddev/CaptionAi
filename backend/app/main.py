"""FastAPI application entrypoint for CaptionAI."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as api_router
from app.core.config import get_settings
from app.core.database import close_db_pools, init_db
from app.core.exceptions import AppError
from app.models.schemas import ErrorDetail, ErrorResponse


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize database schema on startup and close pools on shutdown."""
    settings = get_settings()
    init_db(settings)
    yield
    close_db_pools()


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="AI-powered image understanding, 5-style social media caption & hashtag generator.",
        lifespan=lifespan,
    )

    cors_kwargs: dict = {
        "allow_origins": settings.cors_origin_list,
        "allow_credentials": True,
        "allow_methods": ["*"],
        "allow_headers": ["*"],
    }
    if settings.cors_origin_regex.strip():
        cors_kwargs["allow_origin_regex"] = settings.cors_origin_regex.strip()

    app.add_middleware(CORSMiddleware, **cors_kwargs)

    @app.get("/", tags=["CaptionAI"])
    async def root() -> dict[str, str]:
        """Root service status endpoint for platform checks."""
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "status": "ok",
            "health": "/api/health",
            "docs": "/docs",
        }

    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        payload = ErrorResponse(
            success=False,
            error=ErrorDetail(code=exc.code, message=exc.message, details=exc.details),
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @app.exception_handler(HTTPException)
    async def handle_http_exception(_: Request, exc: HTTPException) -> JSONResponse:
        payload = ErrorResponse(
            success=False,
            error=ErrorDetail(code=f"HTTP_{exc.status_code}", message=str(exc.detail)),
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        payload = ErrorResponse(
            success=False,
            error=ErrorDetail(
                code="VALIDATION_ERROR",
                message="Invalid request payload or missing required file.",
                details={"errors": exc.errors()},
            ),
        )
        return JSONResponse(status_code=422, content=payload.model_dump())

    app.include_router(api_router)
    return app


app = create_app()
