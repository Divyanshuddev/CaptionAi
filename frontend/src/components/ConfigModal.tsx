import { KeyRound, Terminal, X } from 'lucide-react';
import type { HealthResponse } from '../types/caption';

interface ConfigModalProps {
  open: boolean;
  onClose: () => void;
  health: HealthResponse | null;
}

export function ConfigModal({ open, onClose, health }: ConfigModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="hud-card hud-notch w-full max-w-lg rounded-2xl border border-white/10 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E87D3E]/40 bg-[#E87D3E]/15 text-[#E87D3E]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-hud text-lg font-semibold text-[#F2F2F5]">
                AI Provider Configuration
              </h2>
              <p className="font-mono-tech text-[11px] text-[#9A9BA3]">
                {health?.ai_configured
                  ? `ACTIVE: ${health.ai_provider} · ${health.ai_model}`
                  : 'API key missing on backend — configure backend/.env'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7C7D85] transition hover:bg-white/[0.06] hover:text-white"
            aria-label="Close configuration dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-[#9A9BA3]">
          <p>
            CaptionAI keeps all AI API keys strictly on the backend. Configure{' '}
            <code className="rounded bg-[#141417] px-1.5 py-0.5 font-mono-tech text-xs text-[#F2F2F5]">
              backend/.env
            </code>{' '}
            with your vision provider credentials:
          </p>

          <div className="rounded-xl border border-white/10 bg-[#0F0F12] p-4 font-mono-tech text-xs text-[#F2F2F5]">
            <div className="mb-2 flex items-center gap-2 text-[#7C7D85]">
              <Terminal className="h-3.5 w-3.5 text-[#E87D3E]" />
              <span>backend/.env</span>
            </div>
            <pre className="overflow-x-auto leading-relaxed">
{`AI_PROVIDER=openrouter
AI_API_KEY=sk-or-v1-your_openrouter_key_here
AI_MODEL=nvidia/nemotron-3.5-super-vl:free
DATABASE_URL=sqlite:///./caption_ai.db`}
            </pre>
          </div>

          <div className="rounded-xl border border-[#E87D3E]/25 bg-[#E87D3E]/10 p-3.5 text-xs text-[#F4A26E]">
            Supported <code className="font-semibold">AI_PROVIDER</code> values:{' '}
            <span className="font-semibold text-white">openrouter</span>,{' '}
            <span className="font-semibold text-white">gemini</span>,{' '}
            <span className="font-semibold text-white">openai</span>,{' '}
            <span className="font-semibold text-white">anthropic</span>, or{' '}
            <span className="font-semibold text-white">openai_compatible</span>. Restart the
            FastAPI server after updating <code className="font-semibold">.env</code>.
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="font-hud rounded-xl bg-[#E87D3E] px-5 py-2 text-xs font-bold tracking-wider text-[#111114] uppercase transition hover:bg-[#F08A4B]"
          >
            Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
}
