import { useState } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  Flame,
  Hash,
  Heart,
  RefreshCw,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import type { CaptionItem, CaptionStyle } from '../types/caption';

interface CaptionCardProps {
  index: number;
  item: CaptionItem;
  isRegenerating: boolean;
  onCopy: (text: string, label: string) => void;
  onRegenerate: (style: CaptionStyle) => void;
}

interface StyleAccent {
  border: string;
  tag: string;
  accentText: string;
  icon: typeof Sparkles;
}

const STYLE_ACCENTS: Record<CaptionStyle, StyleAccent> = {
  Aesthetic: {
    border: 'border-[#E87D3E]/35 hover:border-[#E87D3E]/70',
    tag: 'border-[#E87D3E]/35 bg-[#E87D3E]/15 text-[#F4A26E]',
    accentText: 'text-[#E87D3E]',
    icon: Sparkles,
  },
  Inspirational: {
    border: 'border-amber-400/25 hover:border-amber-400/60',
    tag: 'border-amber-400/30 bg-amber-400/12 text-amber-300',
    accentText: 'text-amber-300',
    icon: Sun,
  },
  'Short & Catchy': {
    border: 'border-sky-400/25 hover:border-sky-400/60',
    tag: 'border-sky-400/30 bg-sky-400/12 text-sky-300',
    accentText: 'text-sky-300',
    icon: Zap,
  },
  Emotional: {
    border: 'border-rose-400/25 hover:border-rose-400/60',
    tag: 'border-rose-400/30 bg-rose-400/12 text-rose-300',
    accentText: 'text-rose-300',
    icon: Heart,
  },
  'Professional / Trending': {
    border: 'border-emerald-400/25 hover:border-emerald-400/60',
    tag: 'border-emerald-400/30 bg-emerald-400/12 text-emerald-300',
    accentText: 'text-emerald-300',
    icon: Briefcase,
  },
};

export function CaptionCard({
  index,
  item,
  isRegenerating,
  onCopy,
  onRegenerate,
}: CaptionCardProps) {
  const [copiedTarget, setCopiedTarget] = useState<'caption' | 'hashtags' | 'all' | null>(null);
  const accent = STYLE_ACCENTS[item.style] ?? STYLE_ACCENTS.Aesthetic;
  const StyleIcon = accent.icon;

  const hashtagsText = item.hashtags.join(' ');
  const fullText = `${item.caption}\n\n${hashtagsText}`;

  const triggerCopy = (target: 'caption' | 'hashtags' | 'all', text: string, label: string) => {
    onCopy(text, label);
    setCopiedTarget(target);
    window.setTimeout(() => {
      setCopiedTarget((prev) => (prev === target ? null : prev));
    }, 1500);
  };

  return (
    <article
      className={`hud-card hud-notch flex flex-col justify-between rounded-2xl border p-5 shadow-xl shadow-black/45 transition-all duration-200 hover:-translate-y-0.5 ${accent.border}`}
    >
      {/* Card Header mirroring "Cosmic Ship / 22.09.2020" */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`font-hud text-xs font-bold tracking-wider tabular-nums ${accent.accentText}`}
              >
                0{index + 1}
              </span>
              <h3 className="font-hud text-base font-semibold text-[#F2F2F5]">{item.style}</h3>
            </div>
            <span
              className={`mt-1 inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[10px] font-medium ${accent.tag}`}
            >
              <StyleIcon className="h-3 w-3" />
              <span>{item.hashtags.length} HASHTAGS</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onRegenerate(item.style)}
            disabled={isRegenerating}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141417] px-2.5 py-1.5 text-[11px] font-medium text-[#9A9BA3] transition hover:border-[#E87D3E]/50 hover:text-[#E87D3E] disabled:opacity-50"
            title={`Regenerate ${item.style}`}
          >
            <RefreshCw className={`h-3 w-3 ${isRegenerating ? 'animate-spin text-[#E87D3E]' : ''}`} />
            <span>{isRegenerating ? 'Wait' : 'Regenerate'}</span>
          </button>
        </div>

        {/* Caption Copy */}
        <p className="mt-4 text-sm leading-relaxed font-medium text-[#F2F2F5]">
          {item.caption}
        </p>

        {/* Hashtag Pills */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {item.hashtags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onCopy(tag, `Hashtag ${tag}`)}
              className="rounded border border-white/[0.08] bg-[#141417] px-2 py-0.5 font-mono-tech text-[11px] text-[#9A9BA3] transition hover:border-[#E87D3E]/40 hover:text-[#F2F2F5]"
              title="Click to copy hashtag"
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom 3-column Telemetry Action Bar matching "Score / Clue / Errors" */}
      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/[0.07] pt-3.5">
        <button
          type="button"
          onClick={() => triggerCopy('caption', item.caption, `${item.style} caption`)}
          className="flex flex-col items-start rounded-lg border border-white/[0.06] bg-[#141417] px-2.5 py-2 text-left transition hover:border-white/20"
        >
          <span className="text-[10px] text-[#7C7D85]">Caption</span>
          <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-[#F2F2F5]">
            {copiedTarget === 'caption' ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 text-[#9A9BA3]" />
            )}
            <span>Copy</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => triggerCopy('hashtags', hashtagsText, `${item.style} hashtags`)}
          className="flex flex-col items-start rounded-lg border border-white/[0.06] bg-[#141417] px-2.5 py-2 text-left transition hover:border-white/20"
        >
          <span className="text-[10px] text-[#7C7D85]">Hashtags</span>
          <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-[#F2F2F5]">
            {copiedTarget === 'hashtags' ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Hash className="h-3 w-3 text-[#E87D3E]" />
            )}
            <span>Copy</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => triggerCopy('all', fullText, `${item.style} caption & hashtags`)}
          className="flex flex-col items-start rounded-lg border border-[#E87D3E]/35 bg-[#E87D3E]/12 px-2.5 py-2 text-left transition hover:bg-[#E87D3E] hover:text-[#111114] group"
        >
          <span className="text-[10px] text-[#F4A26E] group-hover:text-[#111114]/80">Bundle</span>
          <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-[#E87D3E] group-hover:text-[#111114]">
            {copiedTarget === 'all' ? (
              <Check className="h-3 w-3" />
            ) : (
              <Flame className="h-3 w-3" />
            )}
            <span>Copy All</span>
          </span>
        </button>
      </div>
    </article>
  );
}
