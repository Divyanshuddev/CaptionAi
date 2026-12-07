import { HelpCircle, History, Settings, Wand2 } from 'lucide-react';
import type { HealthResponse } from '../types/caption';

export type ActiveTab = 'generator' | 'history';

interface RightHudSpineProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  historyCount: number;
  health: HealthResponse | null;
  onOpenConfigHelp: () => void;
}

export function RightHudSpine({
  activeTab,
  onTabChange,
  historyCount,
  health,
  onOpenConfigHelp,
}: RightHudSpineProps) {
  const aiReady = health?.ai_configured ?? false;

  return (
    <>
      {/* Mobile / Tablet Top HUD Bar */}
      <header className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#141417]/95 px-4 py-3 lg:hidden">
        <button
          type="button"
          onClick={() => onTabChange('generator')}
          className="flex items-center gap-2.5"
        >
          <span className="font-hud flex h-8 w-8 items-center justify-center rounded-md bg-[#E87D3E] text-sm font-bold text-[#111114] shadow-md shadow-[#E87D3E]/30">
            CA
          </span>
          <div className="text-left">
            <span className="font-hud block text-sm font-bold tracking-wider text-white">
              CaptionAI
            </span>
            <span className="block text-[10px] tracking-widest text-[#7C7D85] uppercase">
              Studio HUD
            </span>
          </div>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTabChange('generator')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'generator'
                ? 'bg-[#E87D3E] text-[#111114]'
                : 'border border-white/10 bg-[#1B1B1F] text-[#9A9BA3]'
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => onTabChange('history')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'history'
                ? 'bg-[#E87D3E] text-[#111114]'
                : 'border border-white/10 bg-[#1B1B1F] text-[#9A9BA3]'
            }`}
          >
            History ({historyCount})
          </button>
          <button
            type="button"
            onClick={onOpenConfigHelp}
            className={`rounded-lg border p-1.5 transition ${
              aiReady
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-[#E87D3E]/40 bg-[#E87D3E]/15 text-[#E87D3E]'
            }`}
            aria-label="AI Provider Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Desktop Right Tactical Spine matching "CS / CYBER SECRET" rail */}
      <aside className="hidden w-14 shrink-0 flex-col items-center justify-between border-l border-white/[0.08] bg-[#131316]/90 py-5 lg:flex">
        <div className="flex flex-col items-center gap-6">
          <button
            type="button"
            onClick={() => onTabChange('generator')}
            className="font-hud flex h-8 w-8 items-center justify-center rounded-md bg-[#E87D3E] text-sm font-bold text-[#111114] shadow-lg shadow-[#E87D3E]/30 transition hover:scale-105"
            title="CaptionAI Studio"
          >
            CA
          </button>

          <nav className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => onTabChange('generator')}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                activeTab === 'generator'
                  ? 'border-[#E87D3E]/60 bg-[#E87D3E]/15 text-[#E87D3E]'
                  : 'border-transparent text-[#7C7D85] hover:border-white/10 hover:text-white'
              }`}
              title="Caption Generator"
              aria-label="Caption Generator"
            >
              <Wand2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onTabChange('history')}
              className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                activeTab === 'history'
                  ? 'border-[#E87D3E]/60 bg-[#E87D3E]/15 text-[#E87D3E]'
                  : 'border-transparent text-[#7C7D85] hover:border-white/10 hover:text-white'
              }`}
              title="Saved History"
              aria-label="Saved History"
            >
              <History className="h-4 w-4" />
              {historyCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E87D3E] px-1 text-[9px] font-bold text-[#111114]">
                  {historyCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Vertical Spaced Label */}
        <div className="pointer-events-none select-none py-4">
          <span
            className="font-mono-tech block text-[10px] tracking-[0.38em] text-[#7C7D85]/70 uppercase"
            style={{ writingMode: 'vertical-rl' }}
          >
            CAPTION AI STUDIO
          </span>
        </div>

        {/* Bottom Utility Icons */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenConfigHelp}
            className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition ${
              aiReady
                ? 'border-white/10 text-[#9A9BA3] hover:border-emerald-500/40 hover:text-emerald-400'
                : 'border-[#E87D3E]/40 bg-[#E87D3E]/10 text-[#E87D3E] hover:bg-[#E87D3E]/20'
            }`}
            title="AI Provider Configuration"
            aria-label="AI Provider Configuration"
          >
            <Settings className="h-4 w-4" />
            <span
              className={`absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full ${
                aiReady ? 'bg-emerald-400' : 'bg-[#E87D3E]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onOpenConfigHelp}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7C7D85] transition hover:bg-white/[0.05] hover:text-white"
            title="Provider Setup Guide"
            aria-label="Provider Setup Guide"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}
