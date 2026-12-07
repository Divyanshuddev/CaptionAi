# CaptionAI – AI Image Caption & Hashtag Generator

**CaptionAI** is a full-stack, dark-mode AI web application that analyzes uploaded images using multimodal vision AI and generates **exactly 5 unique social media captions** in distinct writing styles—each paired with **5–10 relevant hashtags**.

---

## Features

- **Drag-and-Drop Image Upload & Preview**: Supports `JPG`, `JPEG`, `PNG`, and `WEBP` up to 10 MB with client- and server-side validation, file dimensions, and instant preview.
- **Pillow + OpenCV Image Processing**: Validates file magic bytes/integrity, normalizes EXIF orientation, extracts dominant color palettes via OpenCV k-means clustering, classifies scene brightness, and prepares optimized payloads for vision AI.
- **Two-Stage Multimodal AI Pipeline**:
  1. **Visual Understanding**: Identifies main subject, visible objects, people/animals, scene category, activities, mood, colors, visual characteristics, and overall context.
  2. **5-Style Caption Generation**: Produces 5 non-repeating captions (1–3 sentences each) with 5–10 relevant `#Hashtag` tags per caption:
     - `Aesthetic`
     - `Inspirational`
     - `Short & Catchy`
     - `Emotional`
     - `Professional / Trending`
- **Configurable AI Providers**: Switch between **Google Gemini**, **OpenAI**, **Anthropic**, or any **OpenAI-compatible** endpoint (OpenRouter, Groq, Ollama, etc.) via environment variables—API keys remain strictly on the backend.
- **No Fake Fallbacks**: If `AI_API_KEY` is missing or invalid, CaptionAI displays an actionable configuration error rather than fabricated results.
- **One-Click Productivity Controls**: Copy individual captions, copy hashtags, copy a full card, copy all 5 captions at once, regenerate an individual style or all 5 styles, and export results as a `.txt` file.
- **SQLite Generation History**: Automatically persists analyzed images (compact thumbnail + insights + captions) locally in SQLite so you can revisit or delete past generations.

---

## Technology Stack

### Frontend
- **React 19** + **Vite** + **TypeScript**
- **Tailwind CSS v4**
- **Lucide React** icons

### Backend
- **Python 3.12+** managed exclusively with **uv**
- **FastAPI** + **Uvicorn**
- **Pydantic** & **pydantic-settings**
- **Pillow** & **OpenCV (`opencv-python-headless`)**
- **HTTPX** (async AI provider integration)
- **Database**: **Lakebase Postgres (Neon)** via `psycopg` + `psycopg-pool` (pooled `DATABASE_URL` for runtime queries, direct `DATABASE_URL_UNPOOLED` for schema DDL), with automatic SQLite fallback for offline/local tests.

---

## Application Architecture

```
┌────────────────────────┐       HTTP / Multipart       ┌───────────────────────────────────┐
│   React + Vite UI      │ ───────────────────────────► │          FastAPI Backend          │
│  (Dark Mode Studio)    │                              │                                   │
│                        │ ◄─────────────────────────── │  1. Image Validation & Processing │
│ • Upload & Preview     │      Structured JSON         │     (Pillow + OpenCV Metadata)    │
│ • Progressive Loader   │                              │  2. Multimodal Vision AI Stage    │
│ • Image Insights       │                              │  3. 5-Style Caption & Hashtag LLM │
│ • 5 Styled Cards       │                              │  4. SQLite History Persistence    │
│ • History & Export     │                              └─────────────────┬─────────────────┘
└────────────────────────┘                                                │ HTTPS (Backend Key)
                                                                          ▼
                                                        ┌───────────────────────────────────┐
                                                        │   Configurable AI Provider API    │
                                                        │ Gemini / OpenAI / Anthropic / etc │
                                                        └───────────────────────────────────┘
```

---

## Folder Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── routes.py           # /api/health, /api/analyze, /api/regenerate, /api/history
│   │   ├── core/
│   │   │   ├── config.py           # Environment configuration via pydantic-settings
│   │   │   ├── database.py         # SQLite initialization & connections
│   │   │   └── exceptions.py       # Structured domain & HTTP error types
│   │   ├── models/
│   │   │   └── schemas.py          # Pydantic validation & response schemas
│   │   ├── services/
│   │   │   ├── ai_provider.py      # Gemini, OpenAI, Anthropic, OpenAI-compatible client
│   │   │   ├── caption_pipeline.py # Stage 1 (vision) & Stage 2 (5-style captions)
│   │   │   ├── history_service.py  # SQLite CRUD operations
│   │   │   └── image_processor.py  # Pillow & OpenCV validation, colors, resizing
│   │   └── main.py                 # FastAPI app factory & exception handlers
│   ├── tests/
│   │   └── test_api.py             # Backend validation, pipeline & SQLite tests
│   ├── pyproject.toml              # uv dependencies & pytest config
│   └── .env.example
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/             # Navbar, UploadZone, AnalysisLoader, ImageInsights, CaptionCard, ConfigModal, ToastContainer
│   │   ├── hooks/                  # useToast
│   │   ├── pages/                  # GeneratorPage, HistoryPage
│   │   ├── services/               # Typed REST API client
│   │   ├── types/                  # TypeScript interfaces
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Python 3.12+**
- **uv** ([Install uv](https://docs.astral.sh/uv/getting-started/installation/))
- **Node.js 20+** and **npm**
- An API key for one of the supported vision AI providers (`gemini`, `openai`, `anthropic`, or an `openai_compatible` endpoint)

---

## Backend Setup (using uv)

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Sync dependencies and create the virtual environment using `uv`:
   ```bash
   uv sync
   ```

3. Create your environment file from the example:
   ```bash
   cp .env.example .env
   ```

4. Edit `backend/.env` with your AI provider credentials (never commit `.env`):
   ```env
   AI_PROVIDER=openrouter
   AI_API_KEY=sk-or-v1-your_api_key_here
   AI_MODEL=google/gemini-2.5-flash
   DATABASE_URL=sqlite:///./caption_ai.db
   ```

### Provider Configuration Examples

- **OpenRouter (Supports Gemini, GPT-4o, Claude, Qwen-VL, Llama Vision)**:
  ```env
  AI_PROVIDER=openrouter
  AI_API_KEY=sk-or-v1-...
  AI_MODEL=google/gemini-2.5-flash
  ```
- **Google Gemini (Direct)**:
  ```env
  AI_PROVIDER=gemini
  AI_API_KEY=AIza...
  AI_MODEL=gemini-2.5-flash
  ```
- **OpenAI**:
  ```env
  AI_PROVIDER=openai
  AI_API_KEY=sk-...
  AI_MODEL=gpt-4o-mini
  ```
- **Anthropic**:
  ```env
  AI_PROVIDER=anthropic
  AI_API_KEY=sk-ant-...
  AI_MODEL=claude-sonnet-4-20250514
  ```
- **OpenAI-Compatible (OpenRouter, Groq, Ollama)**:
  ```env
  AI_PROVIDER=openai_compatible
  AI_BASE_URL=https://openrouter.ai/api/v1
  AI_API_KEY=sk-or-...
  AI_MODEL=google/gemini-2.5-flash
  ```

### Start the Backend Server

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```bash
cd backend
uv run pytest -v
```

---

## Frontend Setup (using npm)

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. (Optional) Configure the API base URL if not using Vite's `/api` proxy:
   ```bash
   cp .env.example .env
   ```
   > By default, `vite.config.ts` proxies `/api/*` requests directly to `http://localhost:8000`.

### Start the Frontend Dev Server

```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

Build for production:
```bash
cd frontend
npm run build
```

---

## API Documentation

Interactive OpenAPI docs are available when the backend is running at `http://localhost:8000/docs`.

### `GET /api/health`
Returns server status, whether AI credentials are configured, active provider/model, history status, and max upload size.

### `POST /api/analyze`
Accepts `multipart/form-data` with field `file` (`JPG`, `JPEG`, `PNG`, or `WEBP`, max 10 MB).
Returns:
```json
{
  "success": true,
  "history_id": "a1b2c3d4e5f6",
  "image_metadata": {
    "filename": "sunset.jpg",
    "format": "JPEG",
    "width": 1920,
    "height": 1080,
    "size_bytes": 420192,
    "dominant_colors": ["#E58E49", "#1B243B"],
    "brightness": "Balanced"
  },
  "image_analysis": {
    "description": "A warm golden sunset over calm ocean waves.",
    "main_subject": "Ocean sunset",
    "objects": ["Ocean", "Sun", "Waves"],
    "people_and_animals": [],
    "scene": "Beach sunset",
    "activities": ["Sunset reflection on water"],
    "mood": "Peaceful",
    "colors": ["Amber", "Navy Blue"],
    "visual_characteristics": "Golden-hour backlighting",
    "context": "Calm coastal evening"
  },
  "captions": [
    {
      "style": "Aesthetic",
      "caption": "Collecting moments beneath golden skies.",
      "hashtags": ["#Sunset", "#GoldenHour", "#BeachVibes", "#OceanView", "#PeacefulMoments"]
    }
  ],
  "provider": "gemini",
  "model": "gemini-2.5-flash"
}
```
*(Always returns exactly 5 caption objects covering all 5 styles.)*

### `POST /api/regenerate`
Regenerates either all 5 captions or a single caption style from an existing `image_analysis` payload.

### `GET /api/history`
Returns saved SQLite generation history entries ordered newest-first.

### `DELETE /api/history/{id}`
Deletes a saved generation record by ID.

---

## Production Deployment (Vercel + Render + Neon)

- **Backend on Render (`render.yaml` / `backend/`)**:
  - **Root Directory**: `backend`
  - **Build Command**: `pip install --upgrade pip uv && uv sync --frozen --no-dev`
  - **Start Command**: `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - **Health Check Path**: `/api/health`
  - **Environment Variables**: `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `CORS_ORIGINS`, `CORS_ORIGIN_REGEX` (`https://.*\.vercel\.app`), `APP_URL`, `ENABLE_HISTORY`, `MAX_UPLOAD_SIZE_MB`.
- **Frontend on Vercel (`frontend/` + `frontend/vercel.json`)**:
  - **Root Directory**: `frontend`
  - **Build Command**: `npm run build`
  - **Output Directory**: `dist`
  - **Environment Variable**: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`

---

## Troubleshooting

- **"AI API key is not configured" (HTTP 503)**:
  Ensure `backend/.env` exists and defines `AI_PROVIDER`, `AI_API_KEY`, and `AI_MODEL`, then restart `uvicorn`.
- **Frontend cannot connect to backend**:
  Confirm FastAPI is running on port `8000` (`http://localhost:8000/api/health`) and `CORS_ORIGINS` includes your frontend URL (`http://localhost:5173`).
- **Unsupported or corrupted image error**:
  Verify the file is a valid, uncorrupted `.jpg`, `.jpeg`, `.png`, or `.webp` image under 10 MB.
- **OpenCV / Pillow installation issues**:
  Always install dependencies inside `backend/` using `uv sync` rather than system `pip`.
