import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ChevronsRight,
  FileImage,
  FolderOpen,
  ImagePlus,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';

interface UploadZoneProps {
  selectedFile: File | null;
  previewUrl: string | null;
  imageDimensions: { width: number; height: number } | null;
  isAnalyzing: boolean;
  maxUploadSizeMb: number;
  onSelectFile: (file: File) => void;
  onRemoveFile: () => void;
  onAnalyze: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadZone({
  selectedFile,
  previewUrl,
  imageDimensions,
  isAnalyzing,
  maxUploadSizeMb,
  onSelectFile,
  onRemoveFile,
  onAnalyze,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isAnalyzing) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    const file = event.dataTransfer.files?.[0];
    if (file) onSelectFile(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onSelectFile(file);
    event.target.value = '';
  };

  const openPicker = () => {
    if (!isAnalyzing) inputRef.current?.click();
  };

  return (
    <section className="hud-card hud-notch rounded-2xl border border-white/[0.08] p-4 shadow-xl shadow-black/50 sm:p-5">
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
        disabled={isAnalyzing}
      />

      {!previewUrl || !selectedFile ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-all duration-200 ${
            isDragging
              ? 'border-[#E87D3E] bg-[#E87D3E]/10 shadow-inner shadow-[#E87D3E]/20'
              : 'border-white/15 bg-[#121215]/75 hover:border-[#E87D3E]/55 hover:bg-[#151519]'
          }`}
        >
          {/* Corner targeting brackets */}
          <span className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#E87D3E]/50" />
          <span className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-[#E87D3E]/50" />
          <span className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b border-l border-[#E87D3E]/50" />
          <span className="pointer-events-none absolute right-3 bottom-3 h-3 w-3 border-r border-b border-[#E87D3E]/50" />

          <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full border border-[#E87D3E]/35 bg-[#E87D3E]/10 text-[#E87D3E]">
            <UploadCloud className="h-6 w-6" />
          </div>

          <h2 className="font-hud text-lg font-semibold tracking-wide text-[#F2F2F5]">
            DROP TARGET IMAGE TO SCAN
          </h2>
          <p className="mt-1 max-w-md text-xs text-[#9A9BA3] sm:text-sm">
            Drag and drop an image file here, or browse from your device to initiate AI visual
            analysis.
          </p>

          <button
            type="button"
            onClick={openPicker}
            className="font-hud mt-5 inline-flex items-center gap-2 rounded-full border border-[#E87D3E]/50 bg-[#E87D3E]/15 px-6 py-2.5 text-xs font-bold tracking-widest text-[#E87D3E] uppercase shadow-lg shadow-[#E87D3E]/15 transition hover:bg-[#E87D3E] hover:text-[#111114]"
          >
            <FolderOpen className="h-4 w-4" />
            <span>Browse Files</span>
            <ChevronsRight className="h-4 w-4" />
          </button>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 font-mono-tech text-[11px] text-[#7C7D85]">
            <span className="rounded border border-white/10 bg-[#18181C] px-2 py-0.5">JPG</span>
            <span className="rounded border border-white/10 bg-[#18181C] px-2 py-0.5">JPEG</span>
            <span className="rounded border border-white/10 bg-[#18181C] px-2 py-0.5">PNG</span>
            <span className="rounded border border-white/10 bg-[#18181C] px-2 py-0.5">WEBP</span>
            <span>· MAX {maxUploadSizeMb} MB</span>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          {/* Preview Frame with tactical reticles */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0F0F12]"
          >
            <img
              src={previewUrl}
              alt={selectedFile.name}
              className="max-h-[340px] w-full object-contain"
            />
            <span className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t border-l border-[#E87D3E]/70" />
            <span className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t border-r border-[#E87D3E]/70" />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l border-[#E87D3E]/70" />
            <span className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 border-r border-b border-[#E87D3E]/70" />

            {isAnalyzing && (
              <div className="pointer-events-none absolute inset-0 bg-[#0B0B0D]/55 backdrop-blur-[1px]">
                <div className="animate-scan h-20 w-full bg-gradient-to-b from-transparent via-[#E87D3E]/40 to-transparent" />
              </div>
            )}
          </div>

          {/* Control Telemetry Panel */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/[0.07] bg-[#141417]/90 p-4">
            <div className="space-y-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E87D3E]/35 bg-[#E87D3E]/10 text-[#E87D3E]">
                  <FileImage className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F2F2F5]">
                    {selectedFile.name}
                  </p>
                  <p className="font-mono-tech text-[11px] text-[#7C7D85]">
                    TARGET ACQUIRED · READY FOR ANALYSIS
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-white/[0.06] bg-[#1A1A1E] px-3 py-2">
                  <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
                    Payload Size
                  </span>
                  <span className="font-hud mt-0.5 block text-sm font-semibold text-[#F2F2F5] tabular-nums">
                    {formatBytes(selectedFile.size)}
                  </span>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-[#1A1A1E] px-3 py-2">
                  <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
                    Resolution
                  </span>
                  <span className="font-hud mt-0.5 block text-sm font-semibold text-[#F2F2F5] tabular-nums">
                    {imageDimensions
                      ? `${imageDimensions.width}×${imageDimensions.height}`
                      : 'SCANNING'}
                  </span>
                </div>
              </div>
            </div>

            {/* Wide HUD Action Button matching "START THE NEW GAME >>>>>>>" */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing}
                className="font-hud flex w-full items-center justify-between rounded-xl border border-[#E87D3E]/55 bg-gradient-to-r from-[#E87D3E]/25 via-[#E87D3E]/15 to-transparent px-5 py-3 text-xs font-bold tracking-[0.18em] text-[#E87D3E] uppercase shadow-lg shadow-[#E87D3E]/10 transition hover:border-[#E87D3E] hover:bg-[#E87D3E] hover:text-[#111114] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center gap-2">
                  {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isAnalyzing ? 'Analyzing Image...' : 'Analyze Image'}</span>
                </span>
                <span className="font-mono-tech tracking-tighter text-sm">
                  &gt;&gt;&gt;&gt;&gt;&gt;&gt;
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={openPicker}
                  disabled={isAnalyzing}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#1B1B1F] px-3 py-2 text-xs font-medium text-[#F2F2F5] transition hover:border-white/25 disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#E87D3E]" />
                  <span>Replace</span>
                </button>

                <button
                  type="button"
                  onClick={onRemoveFile}
                  disabled={isAnalyzing}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Image</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
