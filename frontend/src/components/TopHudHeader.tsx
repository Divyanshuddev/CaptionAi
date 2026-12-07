import { Sparkles } from 'lucide-react';
import type { HealthResponse } from '../types/caption';

interface TopHudHeaderProps {
  previewUrl: string | null;
  health: HealthResponse | null;
  captionsGenerated: number;
  isAnalyzing: boolean;
  onOpenConfigHelp: () => void;
}

export function TopHudHeader({
  previewUrl,
  health,
  captionsGenerated,
  isAnalyzing,
  onOpenConfigHelp,
}: TopHudHeaderProps) {
  const aiReady = health?.ai_configured ?? false;
  const totalTicks = 20;
  const filledTicks = isAnalyzing ? 12 : captionsGenerated > 0 ? 20 : aiReady ? 16 : 4;

  return (
    <header className="space-y-4">
      {/* Top Identity & HUD Score Row (mirrors "Hello, Cyberman" + "Current score 90") */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#E87D3E]/45 bg-[#1B1B1F] p-1 shadow-lg shadow-[#E87D3E]/10">
            <div className="pointer-events-none absolute -inset-1 rounded-full border border-dashed border-[#E87D3E]/30" />
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Active preview"
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <Sparkles className="h-6 w-6 text-[#E87D3E]" />
            )}
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs text-[#7C7D85]">
              <span>CaptionAI</span>
              <span className="h-1 w-1 rounded-full bg-[#E87D3E]" />
              <span className="font-mono-tech uppercase tracking-wider">
                {aiReady ? 'Vision Ready' : 'Config Needed'}
              </span>
            </div>
            <h1 className="font-hud mt-0.5 text-xl font-bold tracking-wide text-[#F2F2F5] sm:text-2xl">
              Turn Your Images Into Perfect Captions.
            </h1>
            <p className="mt-0.5 text-xs text-[#9A9BA3] sm:text-sm">
              Upload an image and let AI create captions and hashtags ready for social media.
            </p>
          </div>
        </div>

        {/* Right HUD Readout (mirrors "Current score 90" + tick meter) */}
        <div className="flex items-center gap-4 self-start rounded-xl border border-white/[0.06] bg-[#19191D]/80 px-4 py-2.5 sm:self-auto">
          <div>
            <span className="block text-[10px] font-medium tracking-wider text-[#7C7D85] uppercase">
              {captionsGenerated > 0 ? 'Captions Ready' : 'Target Styles'}
            </span>
            <div className="mt-1.5 flex items-center gap-[3px]">
              {Array.from({ length: totalTicks }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-3 w-[2px] rounded-full transition-colors ${
                    idx < filledTicks
                      ? idx >= filledTicks - 4
                        ? 'bg-[#E87D3E]'
                        : 'bg-[#F2F2F5]/80'
                      : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>
          <span className="font-hud text-3xl font-bold tracking-tight text-[#F2F2F5] tabular-nums">
            {captionsGenerated > 0 ? `0${captionsGenerated}` : '05'}
          </span>
        </div>
      </div>

      {/* Stepped Metadata Strip (mirrors "Team / Level / Room" line) */}
      <div className="relative flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-white/[0.08] pt-3.5 text-xs">
        <div>
          <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
            Provider
          </span>
          <span className="font-medium text-[#F2F2F5]">
            {health?.ai_provider ?? 'connecting...'}
          </span>
        </div>

        <div>
          <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
            Vision Model
          </span>
          <span className="font-mono-tech text-[11px] font-medium text-[#F2F2F5]">
            {health?.ai_model ?? 'pending'}
          </span>
        </div>

        <div>
          <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
            Formats
          </span>
          <span className="font-medium text-[#F2F2F5]">
            JPG · JPEG · PNG · WEBP
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenConfigHelp}
          className="ml-auto inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#1B1B1F] px-2.5 py-1 text-[11px] font-medium transition hover:border-[#E87D3E]/50"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              aiReady ? 'bg-emerald-400' : 'bg-[#E87D3E]'
            }`}
          />
          <span className={aiReady ? 'text-emerald-300' : 'text-[#E87D3E]'}>
            {aiReady ? 'API Online' : 'Configure API Key'}
          </span>
        </button>
      </div>
    </header>
  );
}
