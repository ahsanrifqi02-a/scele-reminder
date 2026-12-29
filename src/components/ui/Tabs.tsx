import type { ReactNode } from 'react';

export interface TabItem<T extends string> {
  value: T;
  label: string;
  icon: ReactNode;
  badge?: number;
}

export interface TabsProps<T extends string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel = 'Primary navigation',
  className = '',
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 rounded-[var(--radius-lg)] bg-[var(--bg-subtle)] border border-[var(--border-default)] ${className}`}
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={`inline-flex items-center justify-center gap-2 h-[32px] px-3 rounded-[var(--radius-md)] text-[14px] font-medium leading-[1.3] transition-colors duration-150 cursor-pointer select-none ${
              isActive
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] border border-[var(--border-default)]'
                : 'text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <span className="w-4 h-4 flex items-center justify-center shrink-0">
              {item.icon}
            </span>
            <span>{item.label}</span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span className="px-1 rounded-[var(--radius-sm)] text-[12px] tabular-nums bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
