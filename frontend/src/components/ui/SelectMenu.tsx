'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

export type SelectMenuOption = { value: string; label: string };

const triggerPill =
  'inline-flex max-w-full items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-ink ring-1 ring-black/20 ring-inset transition hover:bg-black/[0.03] hover:ring-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

const triggerField =
  'flex w-full items-center justify-between gap-2 rounded border border-black/60 bg-white px-2.5 py-2 text-left text-sm font-normal text-ink transition hover:border-black/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink';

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
  /** Form girdisi görünümü (modal vb.) */
  variant?: 'pill' | 'field';
  /** Açılır liste overflow/modal içinde kaymasın diye body'ye taşınır */
  portal?: boolean;
  invalid?: boolean;
  /** `below`: her zaman alanın altına (modal formları için) */
  placement?: 'auto' | 'below';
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
  variant = 'pill',
  portal = false,
  invalid = false,
  placement = 'auto',
}: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const [listMaxHeight, setListMaxHeight] = useState(240);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchId = useId();
  const selected = options.find((o) => o.value === value);
  const label = selected?.label ?? placeholder;
  const active = !!value;

  const filtered = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = query.trim().toLocaleLowerCase('tr');
    return options.filter((o) => o.label.toLocaleLowerCase('tr').includes(q));
  }, [options, query, searchable]);

  const updatePanelPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const edge = 8;
    const gap = 6;
    const minW = searchable ? 224 : r.width;
    const width = Math.max(r.width, minW);
    let left = r.left;
    if (left + width > window.innerWidth - edge) left = Math.max(edge, window.innerWidth - width - edge);

    const searchBlock = searchable ? 52 : 0;
    const spaceBelow = window.innerHeight - edge - r.bottom - gap;
    const spaceAbove = r.top - gap - edge;
    const minList = 96;
    const idealList = 220;
    const needBelow = minList + searchBlock;
    const openUp =
      placement !== 'below' && spaceBelow < needBelow && spaceAbove >= needBelow + searchBlock;

    const listRoom = (openUp ? spaceAbove : spaceBelow) - searchBlock;
    const listMax = Math.min(idealList, Math.max(minList, listRoom));

    setListMaxHeight(listMax);
    setPanelStyle({
      position: 'fixed',
      left,
      width,
      zIndex: 120,
      maxHeight: listMax + searchBlock,
      ...(openUp
        ? { bottom: window.innerHeight - r.top + gap, top: 'auto' }
        : { top: r.bottom + gap, bottom: 'auto' }),
    });
  }, [placement, searchable]);

  useLayoutEffect(() => {
    if (!open || !portal) return;
    updatePanelPosition();
    window.addEventListener('resize', updatePanelPosition);
    window.addEventListener('scroll', updatePanelPosition, true);
    return () => {
      window.removeEventListener('resize', updatePanelPosition);
      window.removeEventListener('scroll', updatePanelPosition, true);
    };
  }, [open, portal, updatePanelPosition, filtered.length]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setPanelStyle({});
      return;
    }
    const close = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const panelReady =
    !portal || typeof panelStyle.top === 'number' || typeof panelStyle.bottom === 'number';

  const panel = open && panelReady ? (
    <div
      ref={panelRef}
      style={portal ? panelStyle : undefined}
      className={cn(
        'overflow-hidden rounded-lg border border-line bg-white shadow-pop',
        portal ? '' : 'absolute top-[calc(100%+6px)] left-0 z-50 min-w-[min(100%,12.5rem)]',
        !portal && (searchable ? 'w-56' : 'w-max max-w-[min(100vw-2rem,14rem)]'),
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
        style={portal ? { maxHeight: listMaxHeight } : undefined}
        className={cn(
          'list-none overflow-y-auto overscroll-contain p-1 [scrollbar-color:rgb(0_0_0/0.2)_transparent] [scrollbar-width:thin]',
          !portal && 'max-h-60',
        )}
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
  ) : null;

  return (
    <div ref={rootRef} className={cn('relative min-w-0', variant === 'field' && 'w-full', className)}>
      <button
        ref={triggerRef}
        type="button"
        className={cn(
          variant === 'field' ? triggerField : triggerPill,
          variant === 'pill' && active && 'ring-brand/50 text-brand-dark',
          variant === 'field' && !value && 'text-muted',
          invalid && variant === 'field' && 'border-danger ring-1 ring-danger',
        )}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="truncate">{label}</span>
        <Icon
          name="chevronDown"
          size={18}
          className={cn('shrink-0 text-muted transition', open && 'rotate-180')}
        />
      </button>
      {portal && typeof document !== 'undefined' ? createPortal(panel, document.body) : panel}
    </div>
  );
}