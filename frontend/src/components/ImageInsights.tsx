import { Eye, Layers, Palette, Sparkles, Tag } from 'lucide-react';
import type { ImageAnalysis, ImageMetadata } from '../types/caption';

interface ImageInsightsProps {
  analysis: ImageAnalysis;
  metadata: ImageMetadata;
  provider: string;
  model: string;
}

export function ImageInsights({ analysis, metadata, provider, model }: ImageInsightsProps) {
  return (
    <section className="hud-card hud-notch rounded-2xl border border-white/[0.08] p-5 shadow-xl shadow-black/40">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E87D3E]/40 bg-[#E87D3E]/10 text-[#E87D3E]">
            <Eye className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-hud text-base font-semibold tracking-wide text-[#F2F2F5]">
              Image Insights
            </h2>
            <p className="font-mono-tech text-[11px] text-[#7C7D85]">
              {provider} · {model}
            </p>
          </div>
        </div>

        <div className="font-mono-tech flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#141417] px-3 py-1 text-[11px] text-[#9A9BA3]">
          <span className="text-[#E87D3E]">{metadata.brightness}</span>
          <span className="text-white/20">|</span>
          <span>
            {metadata.width}×{metadata.height}
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.06] bg-[#141417]/85 p-3.5">
          <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
            Main Subject
          </span>
          <p className="font-hud mt-1 text-sm font-semibold text-[#F2F2F5]">
            {analysis.main_subject}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#141417]/85 p-3.5">
          <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
            Scene Category
          </span>
          <p className="font-hud mt-1 text-sm font-semibold text-[#F2F2F5]">{analysis.scene}</p>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#141417]/85 p-3.5">
          <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
            Image Mood
          </span>
          <p className="font-hud mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#E87D3E]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{analysis.mood}</span>
          </p>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-white/[0.06] bg-[#141417]/75 p-3.5">
        <span className="block text-[10px] tracking-wider text-[#7C7D85] uppercase">
          Image Description
        </span>
        <p className="mt-1 text-sm leading-relaxed text-[#F2F2F5]">{analysis.description}</p>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-white/[0.06] bg-[#141417]/75 p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] tracking-wider text-[#7C7D85] uppercase">
            <Tag className="h-3 w-3 text-[#E87D3E]" />
            <span>Detected Objects</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[...analysis.objects, ...analysis.people_and_animals].map((obj, idx) => (
              <span
                key={`${obj}-${idx}`}
                className="rounded border border-white/10 bg-[#1B1B1F] px-2 py-0.5 text-xs text-[#F2F2F5]"
              >
                {obj}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#141417]/75 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] tracking-wider text-[#7C7D85] uppercase">
              <Palette className="h-3 w-3 text-[#E87D3E]" />
              <span>Palette &amp; Activities</span>
            </div>
            {metadata.dominant_colors.length > 0 && (
              <div className="flex items-center gap-1">
                {metadata.dominant_colors.map((hex) => (
                  <span
                    key={hex}
                    title={hex}
                    className="h-3.5 w-3.5 rounded-sm border border-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {analysis.colors.map((color) => (
              <span
                key={color}
                className="rounded border border-[#E87D3E]/25 bg-[#E87D3E]/10 px-2 py-0.5 text-xs text-[#F4A26E]"
              >
                {color}
              </span>
            ))}
            {analysis.activities.map((activity) => (
              <span
                key={activity}
                className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#1B1B1F] px-2 py-0.5 text-xs text-[#9A9BA3]"
              >
                <Layers className="h-3 w-3 text-[#E87D3E]" />
                {activity}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
