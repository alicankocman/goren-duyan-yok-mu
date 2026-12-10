import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Form girdileri için ortak görünüm */
export const inputClass =
  'rounded border border-black/60 bg-white px-2.5 py-2 text-sm text-ink outline-0 focus:ring-1 focus:ring-ink';

export function Field({ label, error, className, children }: { label: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <label className={cn('mb-2.5 flex flex-col gap-1 text-[13px] text-muted', className)}>
      <span>{label}</span>
      {children}
      {error && <small className="text-[13px] text-danger">{error}</small>}
    </label>
  );
}
