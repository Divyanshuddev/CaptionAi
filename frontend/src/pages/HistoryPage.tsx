import { ArrowUpRight, Clock, History, Loader2, Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../types/caption';

interface HistoryPageProps {
  items: HistoryEntry[];
  enabled: boolean;
  isLoading: boolean;
  deletingId: string | null;
  onSelectEntry: (entry: HistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onGoToGenerator: () => void;
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HistoryPage({
  items,
  enabled,
  isLoading,
  deletingId,
  onSelectEntry,
  onDeleteEntry,
  onGoToGenerator,
}: HistoryPageProps) {
  if (isLoading) {
    return (
      <div className="hud-card hud-notch flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] p-8 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#E87D3E]" />
        <p className="mt-3 text-sm text-[#9A9BA3]">Loading archive...</p>
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="hud-card hud-notch rounded-2xl border border-white/[0.08] p-8 text-center">
        <History className="mx-auto h-10 w-10 text-[#7C7D85]" />
        <h2 className="font-hud mt-3 text-lg font-semibold text-[#F2F2F5]">Archive Disabled</h2>
        <p className="mt-1 text-sm text-[#9A9BA3]">
          Enable <code className="text-white">ENABLE_HISTORY=true</code> in{' '}
          <code className="text-white">backend/.env</code> to store generations in SQLite.
        </p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="hud-card hud-notch rounded-2xl border border-white/[0.08] p-10 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E87D3E]/35 bg-[#E87D3E]/10 text-[#E87D3E]">
          <History className="h-6 w-6" />
        </div>
        <h2 className="font-hud mt-4 text-lg font-semibold text-[#F2F2F5]">
          No Archived Captions Yet
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#9A9BA3]">
          Upload and analyze an image in the Studio to save its visual telemetry and 5 captions
          here automatically.
        </p>
        <button
          type="button"
          onClick={onGoToGenerator}
          className="font-hud mt-5 inline-flex items-center gap-2 rounded-xl bg-[#E87D3E] px-5 py-2.5 text-xs font-bold tracking-wider text-[#111114] uppercase transition hover:bg-[#F08A4B]"
        >
          <span>Return to Studio</span>
          <ArrowUpRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-hud text-xl font-bold tracking-wide text-[#F2F2F5]">
            Completed Analyses
          </h2>
          <p className="text-xs text-[#7C7D85]">
            SQLite local archive · {items.length} saved {items.length === 1 ? 'record' : 'records'}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToGenerator}
          className="font-hud inline-flex items-center gap-1.5 rounded-xl border border-[#E87D3E]/45 bg-[#E87D3E]/15 px-3.5 py-2 text-xs font-semibold text-[#E87D3E] transition hover:bg-[#E87D3E] hover:text-[#111114]"
        >
          <span>New Scan</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((entry) => (
          <article
            key={entry.id}
            className="hud-card hud-notch flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] shadow-xl shadow-black/45 transition hover:border-[#E87D3E]/50"
          >
            <div>
              <div className="relative h-40 w-full overflow-hidden bg-[#0F0F12]">
                <img
                  src={entry.thumbnail_data_url}
                  alt={entry.filename}
                  className="h-full w-full object-cover"
                />
                <span className="font-mono-tech absolute right-2.5 bottom-2.5 rounded bg-[#0B0B0D]/85 px-2 py-0.5 text-[10px] text-[#E87D3E] backdrop-blur-sm">
                  {entry.image_analysis.scene}
                </span>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-hud truncate text-sm font-semibold text-[#F2F2F5]">
                    {entry.filename}
                  </h3>
                  <span className="font-hud shrink-0 text-xs font-bold text-[#E87D3E]">
                    0{entry.captions.length}
                  </span>
                </div>

                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#9A9BA3]">
                  {entry.image_analysis.description}
                </p>

                <div className="mt-3 flex items-center gap-1.5 font-mono-tech text-[10px] text-[#7C7D85]">
                  <Clock className="h-3 w-3 text-[#E87D3E]" />
                  <span>{formatDate(entry.created_at)}</span>
                  <span>·</span>
                  <span className="truncate">{entry.model}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-white/[0.07] bg-[#141417] px-4 py-3">
              <button
                type="button"
                onClick={() => onSelectEntry(entry)}
                className="font-hud inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E87D3E]/40 bg-[#E87D3E]/15 px-3 py-1.5 text-xs font-semibold text-[#E87D3E] transition hover:bg-[#E87D3E] hover:text-[#111114]"
              >
                <span>Load Results</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onDeleteEntry(entry.id)}
                disabled={deletingId === entry.id}
                className="inline-flex items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 p-2 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                title="Delete saved entry"
                aria-label={`Delete ${entry.filename}`}
              >
                {deletingId === entry.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
