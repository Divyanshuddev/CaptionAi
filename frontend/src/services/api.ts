import type {
  AnalyzeResponse,
  ApiErrorDetail,
  CaptionStyle,
  HealthResponse,
  HistoryListResponse,
  ImageAnalysis,
  RegenerateResponse,
} from '../types/caption';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
export const API_BASE = rawBaseUrl.replace(/\/+$/, '');
export const IS_PROD_API_UNSET = import.meta.env.PROD && !API_BASE;

export class ApiRequestError extends Error {
  code: string;
  status: number;
  details?: Record<string, unknown>;

  constructor(message: string, code: string, status: number, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiRequestError> {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const data = (await response.json()) as { error?: ApiErrorDetail; detail?: string };
      if (data.error) {
        return new ApiRequestError(
          data.error.message,
          data.error.code,
          response.status,
          data.error.details
        );
      }
      if (data.detail) {
        return new ApiRequestError(data.detail, `HTTP_${response.status}`, response.status);
      }
    } catch {
      // Fallback to HTTP status message
    }
  }
  if (IS_PROD_API_UNSET && response.status === 404) {
    return new ApiRequestError(
      'Backend API URL is not configured. Set VITE_API_BASE_URL in Vercel Environment Variables to your Render backend URL.',
      'BACKEND_URL_MISSING',
      response.status
    );
  }
  return new ApiRequestError(
    `Request failed with status ${response.status}. If the backend is on Render free tier, it may be waking up—please retry in a few seconds.`,
    `HTTP_${response.status}`,
    response.status
  );
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  return (await res.json()) as HealthResponse;
}

export async function analyzeImageFile(file: File): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  return (await res.json()) as AnalyzeResponse;
}

export async function regenerateCaptions(params: {
  imageAnalysis: ImageAnalysis;
  style?: CaptionStyle;
  excludeCaptions?: string[];
  historyId?: string | null;
}): Promise<RegenerateResponse> {
  const res = await fetch(`${API_BASE}/api/regenerate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image_analysis: params.imageAnalysis,
      style: params.style ?? null,
      exclude_captions: params.excludeCaptions ?? [],
      history_id: params.historyId ?? null,
    }),
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  return (await res.json()) as RegenerateResponse;
}

export async function fetchHistory(): Promise<HistoryListResponse> {
  const res = await fetch(`${API_BASE}/api/history`);
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
  return (await res.json()) as HistoryListResponse;
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }
}
