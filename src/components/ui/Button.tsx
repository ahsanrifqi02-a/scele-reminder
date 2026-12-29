import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent)] text-[var(--text-inverse)] border border-transparent hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]',
  secondary:
    'bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-hover)] active:bg-[var(--bg-active)]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:bg-[var(--bg-hover)]',
  danger:
    'bg-[var(--danger)] text-[var(--text-inverse)] border border-transparent hover:bg-[var(--danger-hover)] active:opacity-90',
};

const ACTIVE_SECONDARY_CLASSES =
  'bg-[var(--accent-soft)] text-[var(--accent-soft-text)] border border-[var(--accent-border)] hover:bg-[var(--accent-soft)]';

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'h-[36px] px-3 text-[14px] gap-2',
  sm: 'h-[32px] px-3 text-[12px] gap-2',
  icon: 'h-[32px] w-[32px] p-0 justify-center',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  active = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const variantCls =
    active && (variant === 'secondary' || variant === 'ghost')
      ? ACTIVE_SECONDARY_CLASSES
      : VARIANT_CLASSES[variant];

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium leading-[1.3] rounded-[var(--radius-md)] transition-colors duration-150 cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed shrink-0 ${variantCls} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
