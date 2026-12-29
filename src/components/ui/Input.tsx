import { X } from 'lucide-react';
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  helperText?: string;
  errorText?: string;
  inputSize?: 'md' | 'sm';
  leadingIcon?: ReactNode;
  onClear?: () => void;
}

export function Input({
  label,
  helperText,
  errorText,
  inputSize = 'md',
  leadingIcon,
  onClear,
  className = '',
  id,
  value,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const heightCls = inputSize === 'sm' ? 'h-[32px] text-[12px]' : 'h-[36px] text-[14px]';
  const hasValue = typeof value === 'string' ? value.length > 0 : Boolean(value);

  return (
    <div className="flex flex-col gap-1 min-w-0">
      {label && (
        <label
          htmlFor={inputId}
          className="text-[12px] font-medium leading-[1.3] text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leadingIcon && (
          <span className="pointer-events-none absolute left-3 text-[var(--text-muted)] flex items-center">
            {leadingIcon}
          </span>
        )}
        <input
          id={inputId}
          value={value}
          className={`w-full rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border transition-colors duration-150 focus:outline-none focus:border-[var(--accent)] disabled:opacity-45 disabled:cursor-not-allowed ${
            errorText ? 'border-[var(--danger)]' : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
          } ${heightCls} ${leadingIcon ? 'pl-8' : 'px-3'} ${onClear && hasValue ? 'pr-8' : 'pr-3'} ${className}`}
          {...rest}
        />
        {onClear && hasValue && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear input"
            className="absolute right-1 w-6 h-6 rounded-[var(--radius-sm)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {errorText ? (
        <p className="text-[12px] leading-[1.5] text-[var(--danger-text)]">{errorText}</p>
      ) : helperText ? (
        <p className="text-[12px] leading-[1.5] text-[var(--text-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string;
  helperText?: string;
  selectSize?: 'md' | 'sm';
  children: ReactNode;
}

export function Select({
  label,
  helperText,
  selectSize = 'md',
  className = '',
  id,
  children,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const heightCls = selectSize === 'sm' ? 'h-[32px] text-[12px]' : 'h-[36px] text-[14px]';

  return (
    <div className="flex flex-col gap-1 min-w-0">
      {label && (
        <label
          htmlFor={selectId}
          className="text-[12px] font-medium leading-[1.3] text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full px-3 rounded-[var(--radius-md)] bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--accent)] transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${heightCls} ${className}`}
        {...rest}
      >
        {children}
      </select>
      {helperText && (
        <p className="text-[12px] leading-[1.5] text-[var(--text-muted)]">{helperText}</p>
      )}
    </div>
  );
}
