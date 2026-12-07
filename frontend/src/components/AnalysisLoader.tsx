import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Radio } from 'lucide-react';

const LOADING_STEPS = [
  'Uploading image...',
  'Understanding visual content...',
  'Identifying objects and scenes...',
  'Generating creative captions...',
  'Preparing hashtags...',
];

export function AnalysisLoader() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setStepIndex((prev) => (prev < LOADING_STEPS.length - 1 ? prev + 1 : prev));
    }, 1500);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <section className="hud-card hud-notch rounded-2xl border border-[#E87D3E]/40 p-6 shadow-xl shadow-[#E87D3E]/10">
      <div className="flex flex-col items-center text-center">
        <div className="relative flex h-14 w-14 items-center justify-center">
          <div className="absolute inset-0 animate-ping rounded-full bg-[#E87D3E]/20" />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-[#E87D3E]/60 bg-[#E87D3E]/15 text-[#E87D3E]">
            <Radio className="h-6 w-6 animate-pulse" />
          </div>
        </div>

        <h3 className="font-hud mt-4 text-lg font-semibold tracking-wide text-[#F2F2F5]">
          {LOADING_STEPS[stepIndex]}
        </h3>
        <p className="mt-1 text-xs text-[#9A9BA3]">
          Vision decoder &amp; 5-style caption synthesizer active
        </p>

        <div className="mt-5 grid w-full gap-2 sm:grid-cols-5">
          {LOADING_STEPS.map((label, idx) => {
            const isDone = idx < stepIndex;
            const isActive = idx === stepIndex;

            return (
              <div
                key={label}
                className={`flex flex-col items-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-center transition-all ${
                  isDone
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : isActive
                      ? 'border-[#E87D3E]/60 bg-[#E87D3E]/15 text-[#F2F2F5]'
                      : 'border-white/[0.06] bg-[#141417] text-[#7C7D85]'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : isActive ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#E87D3E]" />
                ) : (
                  <span className="font-mono-tech text-[10px] text-[#7C7D85]">0{idx + 1}</span>
                )}
                <span className="text-[11px] leading-tight font-medium">
                  {label.replace('...', '')}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
