import {
  AlertTriangle,
  CopyCheck,
  Download,
  KeyRound,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { AnalysisLoader } from '../components/AnalysisLoader';
import { CaptionCard } from '../components/CaptionCard';
import { ImageInsights } from '../components/ImageInsights';
import { UploadZone } from '../components/UploadZone';
import type { AnalyzeResponse, ApiErrorDetail, CaptionStyle } from '../types/caption';

interface GeneratorPageProps {
  selectedFile: File | null;
  previewUrl: string | null;
  imageDimensions: { width: number; height: number } | null;
  isAnalyzing: boolean;
  isRegeneratingAll: boolean;
  regeneratingStyle: CaptionStyle | null;
  maxUploadSizeMb: number;
  result: AnalyzeResponse | null;
  errorState: ApiErrorDetail | null;
  onSelectFile: (file: File) => void;
  onRemoveFile: () => void;
  onAnalyze: () => void;
  onRegenerateAll: () => void;
  onRegenerateStyle: (style: CaptionStyle) => void;
  onUploadAnother: () => void;
  onCopy: (text: string, label: string) => void;
  onOpenConfigHelp: () => void;
  onViewAllHistory: () => void;
}

function buildExportText(result: AnalyzeResponse): string {
  const lines: string[] = [
    'CaptionAI – AI Image Caption & Hashtag Generator',
    '=================================================',
    `File: ${result.image_metadata.filename}`,
    `Dimensions: ${result.image_metadata.width}x${result.image_metadata.height} (${result.image_metadata.format})`,
    `Provider: ${result.provider} (${result.model})`,
    '',
    'IMAGE INSIGHTS',
    '--------------',
    `Main Subject: ${result.image_analysis.main_subject}`,
    `Scene: ${result.image_analysis.scene}`,
    `Mood: ${result.image_analysis.mood}`,
    `Detected Objects: ${result.image_analysis.objects.join(', ')}`,
    `Description: ${result.image_analysis.description}`,
    '',
    'GENERATED CAPTIONS',
    '------------------',
  ];

  result.captions.forEach((item, index) => {
    lines.push(`${index + 1}. [${item.style}]`);
    lines.push(item.caption);
    lines.push(item.hashtags.join(' '));
    lines.push('');
  });

  return lines.join('\n');
}

export function GeneratorPage({
  selectedFile,
  previewUrl,
  imageDimensions,
  isAnalyzing,
  isRegeneratingAll,
  regeneratingStyle,
  maxUploadSizeMb,
  result,
  errorState,
  onSelectFile,
  onRemoveFile,
  onAnalyze,
  onRegenerateAll,
  onRegenerateStyle,
  onUploadAnother,
  onCopy,
  onOpenConfigHelp,
  onViewAllHistory,
}: GeneratorPageProps) {
  const handleCopyAllCaptions = () => {
    if (!result) return;
    const formatted = result.captions
      .map((item, idx) => `${idx + 1}. ${item.style}\n${item.caption}\n${item.hashtags.join(' ')}`)
      .join('\n\n');
    onCopy(formatted, 'All 5 captions and hashtags');
  };

  const handleDownloadResults = () => {
    if (!result) return;
    const content = buildExportText(result);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const baseName = result.image_metadata.filename.replace(/\.[^.]+$/, '') || 'caption-ai';
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${baseName}-captions.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const isConfigError = errorState?.code === 'AI_NOT_CONFIGURED';

  return (
    <div className="space-y-6">
      <UploadZone
        selectedFile={selectedFile}
        previewUrl={previewUrl}
        imageDimensions={imageDimensions}
        isAnalyzing={isAnalyzing}
        maxUploadSizeMb={maxUploadSizeMb}
        onSelectFile={onSelectFile}
        onRemoveFile={onRemoveFile}
        onAnalyze={onAnalyze}
      />

      {errorState && !isAnalyzing && (
        <div
          className={`hud-card rounded-2xl border p-4 ${
            isConfigError
              ? 'border-[#E87D3E]/45 bg-[#E87D3E]/10'
              : 'border-rose-500/40 bg-rose-500/10'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              {isConfigError ? (
                <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#E87D3E]" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              )}
              <div>
                <h3 className="font-hud text-sm font-semibold text-[#F2F2F5]">
                  {isConfigError
                    ? 'AI Provider Not Configured'
                    : 'Analysis Halted'}
                </h3>
                <p className="mt-0.5 text-xs text-[#9A9BA3] sm:text-sm">
                  {errorState.message}
                </p>
              </div>
            </div>

            {isConfigError && (
              <button
                type="button"
                onClick={onOpenConfigHelp}
                className="font-hud shrink-0 rounded-xl border border-[#E87D3E]/50 bg-[#E87D3E]/20 px-4 py-2 text-xs font-semibold text-[#E87D3E] transition hover:bg-[#E87D3E] hover:text-[#111114]"
              >
                Setup Instructions
              </button>
            )}
          </div>
        </div>
      )}

      {isAnalyzing && <AnalysisLoader />}

      {result && !isAnalyzing && (
        <div className="space-y-6">
          <ImageInsights
            analysis={result.image_analysis}
            metadata={result.image_metadata}
            provider={result.provider}
            model={result.model}
          />

          {/* Section Header mirroring "Completed Games / View all" */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-hud text-xl font-semibold tracking-wide text-[#F2F2F5]">
                Generated Captions
              </h2>
              <p className="text-xs text-[#7C7D85]">
                5 distinct copy decks ready to copy and deploy
              </p>
            </div>
            <button
              type="button"
              onClick={onViewAllHistory}
              className="text-xs font-semibold text-[#E87D3E] transition hover:text-[#F4A26E]"
            >
              View all
            </button>
          </div>

          {/* 5 Caption Cards */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.captions.map((item, index) => (
              <div
                key={item.style}
                className={
                  index === result.captions.length - 1
                    ? 'md:col-span-2 xl:col-span-2'
                    : ''
                }
              >
                <CaptionCard
                  index={index}
                  item={item}
                  isRegenerating={isRegeneratingAll || regeneratingStyle === item.style}
                  onCopy={onCopy}
                  onRegenerate={onRegenerateStyle}
                />
              </div>
            ))}
          </div>

          {/* Bottom HUD Action Bar matching "START THE NEW GAME >>>>>>>" */}
          <div className="hud-card hud-notch flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] p-4">
            <button
              type="button"
              onClick={onRegenerateAll}
              disabled={isRegeneratingAll || regeneratingStyle !== null}
              className="font-hud inline-flex items-center gap-4 rounded-xl border border-[#E87D3E]/55 bg-gradient-to-r from-[#E87D3E]/25 to-transparent px-5 py-2.5 text-xs font-bold tracking-[0.16em] text-[#E87D3E] uppercase transition hover:bg-[#E87D3E] hover:text-[#111114] disabled:opacity-50"
            >
              <span className="flex items-center gap-2">
                <RefreshCw className={`h-3.5 w-3.5 ${isRegeneratingAll ? 'animate-spin' : ''}`} />
                <span>{isRegeneratingAll ? 'Generating...' : 'Generate Again'}</span>
              </span>
              <span className="font-mono-tech tracking-tighter">&gt;&gt;&gt;&gt;&gt;</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAllCaptions}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141417] px-3.5 py-2 text-xs font-semibold text-[#F2F2F5] transition hover:border-[#E87D3E]/50"
              >
                <CopyCheck className="h-3.5 w-3.5 text-[#E87D3E]" />
                <span>Copy All Captions</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadResults}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#141417] px-3.5 py-2 text-xs font-semibold text-[#F2F2F5] transition hover:border-emerald-400/50"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                <span>Download Results</span>
              </button>

              <button
                type="button"
                onClick={onUploadAnother}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#222228] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2C2C34]"
              >
                <Upload className="h-3.5 w-3.5 text-[#E87D3E]" />
                <span>Upload Another Image</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
