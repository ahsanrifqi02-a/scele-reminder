import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from './Button';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastData {
  id: number;
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastProps {
  toast: ToastData | null;
  onDismiss: () => void;
  durationMs?: number;
}

const ICON_COLOR: Record<ToastTone, string> = {
  info: 'text-[var(--accent)]',
  success: 'text-[var(--success)]',
  warning: 'text-[var(--warning)]',
  danger: 'text-[var(--danger)]',
};

export function Toast({ toast, onDismiss, durationMs = 4500 }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [toast, durationMs, onDismiss]);

  if (!toast) return null;

  const tone = toast.tone ?? 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-[380px] z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-strong)]"
      style={{ boxShadow: 'var(--shadow-popover)' }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className={`shrink-0 ${ICON_COLOR[tone]}`}>
          {tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : tone === 'danger' || tone === 'warning' ? (
            <AlertCircle className="w-4 h-4" />
          ) : (
            <Info className="w-4 h-4" />
          )}
        </span>
        <p className="text-[12px] font-medium leading-[1.5] text-[var(--text-primary)] truncate">
          {toast.message}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {toast.actionLabel && toast.onAction && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              toast.onAction?.();
              onDismiss();
            }}
            className="text-[var(--accent)] px-2"
          >
            {toast.actionLabel}
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
