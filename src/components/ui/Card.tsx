import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Use false for list containers whose rows apply their own 16px padding */
  padded?: boolean;
  children: ReactNode;
}

export function Card({
  padded = true,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-default)] overflow-hidden ${
        padded ? 'p-4' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
