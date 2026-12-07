import { Activity, Maximize2, Sparkles } from 'lucide-react';
import type { AnalyzeResponse, HistoryEntry } from '../types/caption';

interface LeftHudRailProps {
  historyItems: HistoryEntry[];
  activeHistoryId: string | null;
  result: AnalyzeResponse | null;
  onSelectHistory: (entry: HistoryEntry) => void;
  onOpenHistoryTab: () => void;
  onOpenConfigHelp: () => void;
}

const STYLE_MODULES = [
  { id: '01', name: 'Aesthetic', score: 'VIS' },
  { id: '02', name: 'Inspirational', score: 'MOT' },
  { id: '03', name: 'Short & Catchy', score: 'PUNCH' },
  { id: '04', name: 'Emotional', score: 'FEEL' },
  { id: '05', name: 'Pro / Trending', score: 'PRO' },
];

export function LeftHudRail({
  historyItems,
  activeHistoryId,
  result,
  onSelectHistory,
  onOpenHistoryTab,
  onOpenConfigHelp,
}: LeftHudRailProps) {
  const recentItems = historyItems.slice(0, 6);
  const colors = result?.image_metadata.dominant_colors ?? [];

  return (
    <aside className="flex flex-col gap-5">
      {/* Top Card: Mirrors "Leaders / My team" */}
      <div className="hud-card hud-notch rounded-2xl border border-white/[0.07] p-4 shadow-xl shadow-black/50">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-hud text-base font-semibold tracking-wide text-[#F2F2F5]">
              {recentItems.length > 0 ? 'Recent Runs' : 'Style Engines'}
            </h2>
            <p className="text-[11px] text-[#7C7D85]">
              {recentItems.length > 0 ? 'Saved SQLite archive' : '5 active caption modes'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenHistoryTab}
            className="rounded-lg border border-white/[0.08] bg-[#141417] p-1.5 text-[#7C7D85] transition hover:border-[#E87D3E]/50 hover:text-[#E87D3E]"
            title="View full history"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {recentItems.length > 0
            ? recentItems.map((entry, idx) => {
                const isActive = activeHistoryId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelectHistory(entry)}
                    className={`group flex w-full items-center justify-between gap-2.5 rounded-xl px-2 py-1.5 text-left transition ${
                      isActive
                        ? 'bg-[#E87D3E]/12 ring-1 ring-[#E87D3E]/40'
                        : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`h-0.5 w-2 rounded-full transition ${
                          idx === 0 || isActive ? 'bg-[#E87D3E]' : 'bg-white/20'
                        }`}
                      />
                      <img
                        src={entry.thumbnail_data_url}
                        alt={entry.filename}
                        className="h-7 w-7 shrink-0 rounded-full border border-white/15 object-cover"
                      />
                      <span
                        className={`truncate text-xs font-medium ${
                          idx === 0 || isActive
                            ? 'text-[#F2F2F5]'
                            : 'text-[#9A9BA3] group-hover:text-white'
                        }`}
                      >
                        {entry.filename}
                      </span>
                    </div>
                    <span
                      className={`font-hud text-sm font-semibold tabular-nums ${
                        idx === 0 || isActive ? 'text-[#E87D3E]' : 'text-[#9A9BA3]'
                      }`}
                    >
                      0{entry.captions.length}
                    </span>
                  </button>
                );
              })
            : STYLE_MODULES.map((mod, idx) => (
                <div
                  key={mod.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl px-2 py-1.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`h-0.5 w-2 rounded-full ${
                        idx === 0 ? 'bg-[#E87D3E]' : 'bg-white/20'
                      }`}
                    />
                    <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-[#141417]">
                      <Sparkles
                        className={`h-3.5 w-3.5 ${
                          idx === 0 ? 'text-[#E87D3E]' : 'text-[#7C7D85]'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        idx === 0 ? 'text-[#F2F2F5]' : 'text-[#9A9BA3]'
                      }`}
                    >
                      {mod.name}
                    </span>
                  </div>
                  <span
                    className={`font-hud text-xs font-semibold tracking-wider ${
                      idx === 0 ? 'text-[#E87D3E]' : 'text-[#7C7D85]'
                    }`}
                  >
                    {mod.score}
                  </span>
                </div>
              ))}
        </div>
      </div>

      {/* Bottom Card: Mirrors "Statistics / Open" */}
      <div className="hud-card hud-notch rounded-2xl border border-white/[0.07] p-4 shadow-xl shadow-black/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#E87D3E]" />
            <h2 className="font-hud text-base font-semibold tracking-wide text-[#F2F2F5]">
              Telemetry
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenConfigHelp}
            className="text-xs font-semibold text-[#E87D3E] transition hover:text-[#F4A26E]"
          >
            Open
          </button>
        </div>

        {/* Spline Waveform matching Statistics card */}
        <div className="relative mt-4 rounded-xl border border-white/[0.05] bg-[#131316]/90 px-2 pt-3 pb-2">
          <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#7C7D85]">
            <span>100</span>
            <span className="text-[#E87D3E]">
              {result ? result.image_metadata.brightness : 'STANDBY'}
            </span>
          </div>
          <svg
            viewBox="0 0 220 72"
            className="mt-1 h-16 w-full overflow-visible"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="hudWaveGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#7C7D85" />
                <stop offset="55%" stopColor="#E87D3E" />
                <stop offset="100%" stopColor="#F2F2F5" />
              </linearGradient>
            </defs>
            <line x1="0" y1="20" x2="220" y2="20" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
            <line x1="0" y1="48" x2="220" y2="48" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
            <path
              d="M 4 24 C 24 8, 36 58, 58 46 C 78 34, 88 22, 110 42 C 132 62, 146 14, 168 28 C 188 40, 200 18, 216 34"
              fill="none"
              stroke="url(#hudWaveGrad)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="4" cy="24" r="3" fill="#F2F2F5" />
            <circle cx="58" cy="46" r="3" fill="#E87D3E" />
            <circle cx="110" cy="42" r="3" fill="#F2F2F5" />
            <circle cx="168" cy="28" r="3.5" fill="#E87D3E" />
            <circle cx="216" cy="34" r="2.5" fill="#7C7D85" />
          </svg>
          <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#7C7D85]">
            <span>00</span>
            <span>VISION SIGNAL</span>
          </div>
        </div>

        {/* Dominant Swatches */}
        <div className="mt-3 flex items-center justify-between text-[11px]">
          <span className="text-[#7C7D85]">Color Matrix</span>
          <div className="flex items-center gap-1.5">
            {(colors.length > 0 ? colors : ['#E87D3E', '#52525B', '#27272A']).map((hex) => (
              <span
                key={hex}
                title={hex}
                className="h-3.5 w-3.5 rounded-sm border border-white/20"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
