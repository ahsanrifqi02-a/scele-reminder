import { X } from 'lucide-react';
import { useEffect, useId, type ReactNode } from 'react';
import { Button } from './Button';
import { Tooltip } from './Tooltip';

export interface ModalProps {
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  headerExtra?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

const MAX_WIDTH: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'max-w-[400px]',
  md: 'max-w-[520px]',
  lg: 'max-w-[680px]',
};

export function Modal({
  title,
  description,
  size = 'md',
  headerExtra,
  footer,
  onClose,
  children,
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--bg-overlay)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full ${MAX_WIDTH[size]} max-h-[88vh] rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-default)] flex flex-col overflow-hidden`}
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <div className="p-4 border-b border-[var(--border-default)] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-[16px] font-semibold leading-[1.3] text-[var(--text-primary)] truncate"
            >
              {title}
            </h2>
            {description && (
              <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] mt-1">
                {description}
              </p>
            )}
            {headerExtra && <div className="mt-3">{headerExtra}</div>}
          </div>

          <Tooltip content="Close" align="right">
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close dialog"
            >
              <X className="w-4 h-4" />
            </Button>
          </Tooltip>
        </div>

        <div className="flex-1 overflow-y-auto p-4">{children}</div>

        {footer && (
          <div className="p-4 border-t border-[var(--border-default)] bg-[var(--bg-canvas)] flex items-center justify-between gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
