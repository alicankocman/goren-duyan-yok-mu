'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export type StatusNoticeTone = 'success' | 'danger' | 'info';

const inlineTone: Record<StatusNoticeTone, string> = {
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-black/5 text-ink',
};

const toastTone: Record<StatusNoticeTone, string> = {
  success: 'border-success/40 bg-white text-ink',
  danger: 'border-danger/40 bg-white text-ink',
  info: 'border-black/15 bg-white text-ink',
};

const toastIcon: Record<StatusNoticeTone, string> = {
  success: '✓',
  danger: '!',
  info: 'i',
};

export type StatusNoticeVariant = 'inline' | 'toast';

/** top-end: navbar alti sag. bottom: ekran alti orta (snackbar). */
export type ToastPlacement = 'top-end' | 'bottom';

export interface StatusNoticeProps {
  show: boolean;
  tone?: StatusNoticeTone;
  variant?: StatusNoticeVariant;
  toastPlacement?: ToastPlacement;
  children: ReactNode;
  className?: string;
  autoHideMs?: number;
  onHide?: () => void;
}

const APP_MAX_W = 'max-w-[1128px]';

export function StatusNotice({
  show,
  tone = 'success',
  variant = 'inline',
  toastPlacement = 'bottom',
  children,
  className,
  autoHideMs,
  onHide,
}: StatusNoticeProps) {
  useEffect(() => {
    if (!show || !autoHideMs || !onHide) return;
    const t = window.setTimeout(onHide, autoHideMs);
    return () => window.clearTimeout(t);
  }, [show, autoHideMs, onHide]);

  if (!show) return null;

  const isToast = variant === 'toast';

  const notice = (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'm-0 flex items-start gap-2.5 text-sm leading-snug',
        isToast
          ? cn('rounded-xl border px-4 py-3 shadow-pop', toastTone[tone])
          : cn('rounded-lg px-3.5 py-2.5 font-medium', inlineTone[tone]),
        className,
      )}
    >
      {isToast && (
        <span
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white',
            tone === 'success' && 'bg-success',
            tone === 'danger' && 'bg-danger',
            tone === 'info' && 'bg-black/50',
          )}
          aria-hidden
        >
          {toastIcon[tone]}
        </span>
      )}
      <span className="min-w-0 flex-1 pt-0.5">{children}</span>
    </div>
  );

  if (isToast && typeof document !== 'undefined') {
    const topEnd = toastPlacement === 'top-end';
    return createPortal(
      <div
        className={cn(
          'pointer-events-none fixed inset-x-0 z-[60] px-4',
          topEnd
            ? 'top-[calc(var(--app-header-h)+12px)]'
            : 'bottom-[max(1.25rem,env(safe-area-inset-bottom))]',
        )}
        aria-live="polite"
      >
        <div className={cn('mx-auto flex', APP_MAX_W, topEnd ? 'justify-end' : 'justify-center')}>
          <div className="pointer-events-auto w-full max-w-md">{notice}</div>
        </div>
      </div>,
      document.body,
    );
  }

  return notice;
}

const DEFAULT_HIDE_MS = 4000;

export function useTimedNotice(autoHideMs = DEFAULT_HIDE_MS) {
  const [message, setMessage] = useState<string | null>(null);
  const show = useCallback((text: string) => setMessage(text), []);
  const hide = useCallback(() => setMessage(null), []);
  return {
    visible: message !== null,
    message,
    show,
    hide,
    autoHideMs,
  };
}