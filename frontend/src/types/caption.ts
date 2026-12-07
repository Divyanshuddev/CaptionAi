export type CaptionStyle =
  | 'Aesthetic'
  | 'Inspirational'
  | 'Short & Catchy'
  | 'Emotional'
  | 'Professional / Trending';

export interface ImageMetadata {
  filename: string;
  format: string;
  width: number;
  height: number;
  size_bytes: number;
  dominant_colors: string[];
  brightness: string;
}

export interface ImageAnalysis {
  description: string;
  main_subject: string;
  objects: string[];
  people_and_animals: string[];
  scene: string;
  activities: string[];
  mood: string;
  colors: string[];
  visual_characteristics: string;
  context: string;
}

export interface CaptionItem {
  style: CaptionStyle;
  caption: string;
  hashtags: string[];
}

export interface AnalyzeResponse {
  success: boolean;
  history_id: string | null;
  image_metadata: ImageMetadata;
  image_analysis: ImageAnalysis;
  captions: CaptionItem[];
  provider: string;
  model: string;
}

export interface RegenerateResponse {
  success: boolean;
  captions: CaptionItem[];
  provider: string;
  model: string;
}

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  ai_configured: boolean;
  ai_provider: string;
  ai_model: string;
  caption_model: string;
  history_enabled: boolean;
  database_backend?: string;
  neon_branch?: string | null;
  max_upload_size_mb: number;
}

export interface HistoryEntry {
  id: string;
  created_at: string;
  filename: string;
  thumbnail_data_url: string;
  image_metadata: ImageMetadata;
  image_analysis: ImageAnalysis;
  captions: CaptionItem[];
  provider: string;
  model: string;
}

export interface HistoryListResponse {
  success: boolean;
  enabled: boolean;
  items: HistoryEntry[];
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
