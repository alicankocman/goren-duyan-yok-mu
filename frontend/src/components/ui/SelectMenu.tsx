'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

export type SelectMenuOption = { value: string; label: string };

const triggerBase =
  'inline-flex max-w-full items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-ink ring-1 ring-black/20 ring-inset transition hover:bg-black/[0.03] hover:ring-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

type SelectMenuProps = {
  value: string;
  onChange: (value: string) => void;
  options: SelectMenuOption[];
  placeholder: string;
  'aria-label': string;
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
  panelClassName?: string;
};

export function SelectMenu({
  value,
  onChange,
  options,
  placeholder,
  'aria-label': ariaLabel,
  searchable = false,
  searchPlaceholder = 'Ara…',
  className,
  panelClassName,
}: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchId = useId();
  const selected = options.find((o) => o.value === value);
  const label = selected?.label ?? placeholder;
  const active = !!value;

  const filtered = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = query.trim().toLocaleLowerCase('tr');
    return options.filter((o) => o.label.toLocaleLowerCase('tr').includes(q));
  }, [options, query, searchable]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const close = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={cn('relative min-w-0', className)}>
      <button
        type="button"
        className={cn(triggerBase, active && 'ring-brand/50 text-brand-dark')}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="truncate">{label}</span>
        <Icon
          name="chevronDown"
          size={18}
          className={cn('shrink-0 text-muted transition', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div
          className={cn(
            'absolute top-[calc(100%+6px)] left-0 z-50 min-w-[min(100%,12.5rem)] overflow-hidden rounded-lg border border-line bg-white shadow-pop',
            searchable ? 'w-56' : 'w-max max-w-[min(100vw-2rem,14rem)]',
            panelClassName,
          )}
        >
          {searchable && (
            <div className="border-b border-line p-2">
              <div className="flex items-center gap-1.5 rounded-md bg-[#eef3f8] px-2 py-1.5 ring-1 ring-black/10 ring-inset">
                <Icon name="search" size={16} className="shrink-0 text-muted" />
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
                  autoComplete="off"
                />
              </div>
            </div>
          )}
          <ul
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-60 list-none overflow-y-auto overscroll-contain p-1 [scrollbar-color:rgb(0_0_0/0.2)_transparent] [scrollbar-width:thin]"
          >
            {filtered.map((o) => {
              const on = o.value === value;
              return (
                <li key={o.value || '__all__'} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition',
                      on ? 'bg-brand-soft text-brand-dark' : 'text-ink hover:bg-black/[0.04]',
                    )}
                    onClick={() => pick(o.value)}
                  >
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    {on && <Icon name="check" size={16} className="shrink-0 text-brand" />}
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-2.5 py-3 text-center text-xs text-muted" role="presentation">
                Sonuç bulunamadı
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}