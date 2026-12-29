import type { ReactNode } from 'react';

export interface TooltipProps {
  content: string;
  position?: 'top' | 'bottom';
  align?: 'center' | 'right' | 'left';
  children: ReactNode;
}

export function Tooltip({
  content,
  position = 'bottom',
  align = 'center',
  children,
}: TooltipProps) {
  const posCls = position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';
  const alignCls =
    align === 'right'
      ? 'right-0'
      : align === 'left'
        ? 'left-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span className="relative inline-flex group/tip">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-50 whitespace-nowrap px-2 py-1 rounded-[var(--radius-sm)] text-[12px] font-medium leading-[1.3] bg-[var(--text-primary)] text-[var(--text-inverse)] opacity-0 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 transition-opacity duration-150 ${posCls} ${alignCls}`}
        style={{ boxShadow: 'var(--shadow-popover)' }}
      >
        {content}
      </span>
    </span>
  );
}
