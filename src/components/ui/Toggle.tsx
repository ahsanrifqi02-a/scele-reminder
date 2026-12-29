import { useId } from 'react';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleProps) {
  const id = useId();

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={`block text-[14px] font-medium leading-[1.3] text-[var(--text-primary)] ${
            disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          {label}
        </label>
        {description && (
          <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] mt-1">
            {description}
          </p>
        )}
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex items-center h-[24px] w-[44px] rounded-[var(--radius-pill)] transition-colors duration-150 shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
          checked
            ? 'bg-[var(--accent)]'
            : 'bg-[var(--bg-hover)] border border-[var(--border-strong)]'
        }`}
      >
        <span
          className={`inline-block w-[18px] h-[18px] rounded-[var(--radius-pill)] bg-[var(--bg-surface)] transition-transform duration-150 ${
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </div>
  );
}
