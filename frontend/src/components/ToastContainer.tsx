import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '../types/caption';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-[#E87D3E]" />
          );

        const borderClass =
          toast.type === 'success'
            ? 'border-emerald-500/35'
            : toast.type === 'error'
              ? 'border-rose-500/35'
              : 'border-[#E87D3E]/35';

        return (
          <div
            key={toast.id}
            className={`hud-card flex items-start gap-3 rounded-xl border ${borderClass} p-3.5 shadow-2xl shadow-black/60 backdrop-blur-md`}
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="font-hud text-sm font-semibold text-[#F2F2F5]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-[#9A9BA3]">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-lg p-1 text-[#7C7D85] transition hover:bg-white/[0.06] hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
