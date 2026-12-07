import { useCallback, useEffect, useState } from 'react';
import { ConfigModal } from './components/ConfigModal';
import { LeftHudRail } from './components/LeftHudRail';
import { RightHudSpine, type ActiveTab } from './components/RightHudSpine';
import { ToastContainer } from './components/ToastContainer';
import { TopHudHeader } from './components/TopHudHeader';
import { useToast } from './hooks/useToast';
import { GeneratorPage } from './pages/GeneratorPage';
import { HistoryPage } from './pages/HistoryPage';
import {
  ApiRequestError,
  IS_PROD_API_UNSET,
  analyzeImageFile,
  deleteHistoryEntry,
  fetchHealth,
  fetchHistory,
  regenerateCaptions,
} from './services/api';
import type {
  AnalyzeResponse,
  ApiErrorDetail,
  CaptionStyle,
  HealthResponse,
  HistoryEntry,
} from './types/caption';

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function App() {
  const { toasts, showToast, dismissToast } = useToast();

  const [activeTab, setActiveTab] = useState<ActiveTab>('generator');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [configModalOpen, setConfigModalOpen] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [historyPreviewUrl, setHistoryPreviewUrl] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(
    null
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRegeneratingAll, setIsRegeneratingAll] = useState(false);
  const [regeneratingStyle, setRegeneratingStyle] = useState<CaptionStyle | null>(null);

  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [errorState, setErrorState] = useState<ApiErrorDetail | null>(null);

  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>([]);
  const [historyEnabled, setHistoryEnabled] = useState(true);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null);

  const maxUploadSizeMb = health?.max_upload_size_mb ?? 10;

  const loadHealthAndHistory = useCallback(async () => {
    try {
      const healthData = await fetchHealth();
      setHealth(healthData);
    } catch {
      setHealth(null);
    }

    setIsLoadingHistory(true);
    try {
      const hist = await fetchHistory();
      setHistoryEnabled(hist.enabled);
      setHistoryItems(hist.items);
    } catch {
      // Backend might be offline initially
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHealthAndHistory();
  }, [loadHealthAndHistory]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const clearPreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }
      return null;
    });
    setSelectedFile(null);
    setHistoryPreviewUrl(null);
    setImageDimensions(null);
  }, []);

  const handleSelectFile = useCallback(
    (file: File) => {
      const lowerName = file.name.toLowerCase();
      const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
      const hasValidMime = !file.type || ALLOWED_MIME_TYPES.has(file.type.toLowerCase());

      if (!hasValidExt || !hasValidMime) {
        showToast({
          type: 'error',
          title: 'Unsupported image format',
          description: 'Please choose a JPG, JPEG, PNG, or WEBP image.',
        });
        return;
      }

      const maxBytes = maxUploadSizeMb * 1024 * 1024;
      if (file.size > maxBytes) {
        showToast({
          type: 'error',
          title: 'File too large',
          description: `Maximum upload size is ${maxUploadSizeMb} MB.`,
        });
        return;
      }

      if (file.size === 0) {
        showToast({
          type: 'error',
          title: 'Empty file',
          description: 'The selected image file is empty.',
        });
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const probe = new Image();
      probe.onload = () => {
        setImageDimensions({ width: probe.naturalWidth, height: probe.naturalHeight });
      };
      probe.onerror = () => {
        setImageDimensions(null);
      };
      probe.src = objectUrl;

      setPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) {
          URL.revokeObjectURL(prev);
        }
        return objectUrl;
      });
      setHistoryPreviewUrl(null);
      setSelectedFile(file);
      setResult(null);
      setErrorState(null);
    },
    [maxUploadSizeMb, showToast]
  );

  const handleRemoveFile = useCallback(() => {
    clearPreview();
    setResult(null);
    setErrorState(null);
  }, [clearPreview]);

  const handleAnalyze = useCallback(async () => {
    if (!selectedFile || isAnalyzing) return;

    setIsAnalyzing(true);
    setErrorState(null);

    try {
      const data = await analyzeImageFile(selectedFile);
      setResult(data);
      showToast({
        type: 'success',
        title: 'Analysis complete',
        description: 'Generated 5 unique captions with tailored hashtags.',
      });
      try {
        const hist = await fetchHistory();
        setHistoryEnabled(hist.enabled);
        setHistoryItems(hist.items);
      } catch {
        // Non-fatal
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setErrorState({ code: err.code, message: err.message, details: err.details });
        showToast({
          type: 'error',
          title:
            err.code === 'AI_NOT_CONFIGURED'
              ? 'AI API key required'
              : 'Image analysis failed',
          description: err.message,
        });
      } else {
        const message = IS_PROD_API_UNSET
          ? 'VITE_API_BASE_URL is not set on Vercel. Add your Render backend URL in Vercel Environment Variables and redeploy.'
          : 'Could not connect to the CaptionAI backend server. Ensure the backend is running (Render free tier may take ~30s to wake up).';
        setErrorState({ code: 'NETWORK_ERROR', message });
        showToast({
          type: 'error',
          title: 'Connection error',
          description: message,
        });
      }
    } finally {
      setIsAnalyzing(false);
    }
  }, [isAnalyzing, selectedFile, showToast]);

  const handleRegenerateAll = useCallback(async () => {
    if (!result || isRegeneratingAll || regeneratingStyle !== null) return;

    setIsRegeneratingAll(true);
    setErrorState(null);
    try {
      const exclude = result.captions.map((c) => c.caption);
      const regenerated = await regenerateCaptions({
        imageAnalysis: result.image_analysis,
        excludeCaptions: exclude,
        historyId: result.history_id,
      });
      setResult((prev) =>
        prev
          ? {
              ...prev,
              captions: regenerated.captions,
              provider: regenerated.provider,
              model: regenerated.model,
            }
          : prev
      );
      showToast({
        type: 'success',
        title: 'Fresh captions generated',
        description: 'All 5 caption styles were regenerated.',
      });
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to regenerate captions. Please try again.';
      showToast({ type: 'error', title: 'Regeneration failed', description: message });
    } finally {
      setIsRegeneratingAll(false);
    }
  }, [isRegeneratingAll, regeneratingStyle, result, showToast]);

  const handleRegenerateStyle = useCallback(
    async (style: CaptionStyle) => {
      if (!result || isRegeneratingAll || regeneratingStyle !== null) return;

      setRegeneratingStyle(style);
      try {
        const exclude = result.captions.map((c) => c.caption);
        const regenerated = await regenerateCaptions({
          imageAnalysis: result.image_analysis,
          style,
          excludeCaptions: exclude,
          historyId: result.history_id,
        });
        const updatedItem = regenerated.captions[0];
        if (updatedItem) {
          setResult((prev) =>
            prev
              ? {
                  ...prev,
                  captions: prev.captions.map((item) =>
                    item.style === style ? updatedItem : item
                  ),
                }
              : prev
          );
          showToast({
            type: 'success',
            title: `${style} caption refreshed`,
          });
        }
      } catch (err) {
        const message =
          err instanceof ApiRequestError
            ? err.message
            : `Failed to regenerate ${style} caption.`;
        showToast({ type: 'error', title: 'Regeneration failed', description: message });
      } finally {
        setRegeneratingStyle(null);
      }
    },
    [isRegeneratingAll, regeneratingStyle, result, showToast]
  );

  const handleCopy = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast({
          type: 'success',
          title: 'Copied to clipboard',
          description: label,
        });
      } catch {
        showToast({
          type: 'error',
          title: 'Copy failed',
          description: 'Clipboard permission was denied by the browser.',
        });
      }
    },
    [showToast]
  );

  const handleSelectHistoryEntry = useCallback((entry: HistoryEntry) => {
    setResult({
      success: true,
      history_id: entry.id,
      image_metadata: entry.image_metadata,
      image_analysis: entry.image_analysis,
      captions: entry.captions,
      provider: entry.provider,
      model: entry.model,
    });
    setHistoryPreviewUrl(entry.thumbnail_data_url);
    setErrorState(null);
    setActiveTab('generator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDeleteHistoryEntry = useCallback(
    async (id: string) => {
      setDeletingHistoryId(id);
      try {
        await deleteHistoryEntry(id);
        setHistoryItems((prev) => prev.filter((item) => item.id !== id));
        if (result?.history_id === id) {
          setResult((prev) => (prev ? { ...prev, history_id: null } : prev));
        }
        showToast({
          type: 'info',
          title: 'History entry deleted',
        });
      } catch (err) {
        const message =
          err instanceof ApiRequestError ? err.message : 'Failed to delete history entry.';
        showToast({ type: 'error', title: 'Delete failed', description: message });
      } finally {
        setDeletingHistoryId(null);
      }
    },
    [result?.history_id, showToast]
  );

  return (
    <div className="relative min-h-screen bg-[#0B0B0D] px-2 py-3 text-[#F2F2F5] sm:px-6 sm:py-6">
      {/* Subtle outer warm obsidian vignette */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -bottom-32 left-1/4 h-[420px] w-[420px] rounded-full bg-[#E87D3E]/12 blur-[130px]" />
        <div className="absolute -top-32 right-1/4 h-[340px] w-[340px] rounded-full bg-[#E87D3E]/6 blur-[140px]" />
      </div>

      {/* Main Tactical HUD Cockpit Frame */}
      <div className="hud-surface hud-reticle relative mx-auto flex min-h-[calc(100vh-3rem)] max-w-[1360px] flex-col overflow-hidden rounded-3xl border border-white/[0.09] shadow-[0_30px_90px_rgba(0,0,0,0.85)] lg:flex-row">
        {/* Bottom-left amber console floor reflection */}
        <div className="pointer-events-none absolute -bottom-24 left-[220px] h-64 w-80 rounded-full bg-[#E87D3E]/18 blur-[95px]" />

        {/* Mobile Header (shown < lg) + Desktop Right Spine (shown >= lg, rendered inside flex order) */}
        <div className="lg:order-3 lg:flex">
          <RightHudSpine
            activeTab={activeTab}
            onTabChange={setActiveTab}
            historyCount={historyItems.length}
            health={health}
            onOpenConfigHelp={() => setConfigModalOpen(true)}
          />
        </div>

        {/* Left HUD Rail */}
        <div className="relative z-10 order-2 w-full shrink-0 p-4 sm:p-6 lg:order-1 lg:w-[270px]">
          <LeftHudRail
            historyItems={historyItems}
            activeHistoryId={result?.history_id ?? null}
            result={result}
            onSelectHistory={handleSelectHistoryEntry}
            onOpenHistoryTab={() => setActiveTab('history')}
            onOpenConfigHelp={() => setConfigModalOpen(true)}
          />
        </div>

        {/* Glowing Amber Vertical Divider */}
        <div className="amber-spine-glow hidden w-[1.5px] shrink-0 lg:order-2 lg:block" />

        {/* Main Center Workspace */}
        <main className="relative z-10 order-1 flex-1 p-4 sm:p-6 lg:order-2 lg:p-8">
          <div className="space-y-6">
            <TopHudHeader
              previewUrl={previewUrl ?? historyPreviewUrl}
              health={health}
              captionsGenerated={result?.captions.length ?? 0}
              isAnalyzing={isAnalyzing}
              onOpenConfigHelp={() => setConfigModalOpen(true)}
            />

            {activeTab === 'generator' ? (
              <GeneratorPage
                selectedFile={selectedFile}
                previewUrl={previewUrl}
                imageDimensions={imageDimensions}
                isAnalyzing={isAnalyzing}
                isRegeneratingAll={isRegeneratingAll}
                regeneratingStyle={regeneratingStyle}
                maxUploadSizeMb={maxUploadSizeMb}
                result={result}
                errorState={errorState}
                onSelectFile={handleSelectFile}
                onRemoveFile={handleRemoveFile}
                onAnalyze={() => void handleAnalyze()}
                onRegenerateAll={() => void handleRegenerateAll()}
                onRegenerateStyle={(style) => void handleRegenerateStyle(style)}
                onUploadAnother={handleRemoveFile}
                onCopy={(text, label) => void handleCopy(text, label)}
                onOpenConfigHelp={() => setConfigModalOpen(true)}
                onViewAllHistory={() => setActiveTab('history')}
              />
            ) : (
              <HistoryPage
                items={historyItems}
                enabled={historyEnabled}
                isLoading={isLoadingHistory}
                deletingId={deletingHistoryId}
                onSelectEntry={handleSelectHistoryEntry}
                onDeleteEntry={(id) => void handleDeleteHistoryEntry(id)}
                onGoToGenerator={() => setActiveTab('generator')}
              />
            )}
          </div>
        </main>
      </div>

      <ConfigModal
        open={configModalOpen}
        onClose={() => setConfigModalOpen(false)}
        health={health}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
