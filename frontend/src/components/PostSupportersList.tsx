'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { api } from '@/lib/api';
import type { PostSupporter } from '@/lib/types';
import { timeAgo, userHref } from '@/lib/utils';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import { Spinner } from './ui/Spinner';

const INITIAL_LIMIT = 20;
const MORE_LIMIT = 30;

function supporterMatches(s: PostSupporter, q: string) {
  const ql = q.toLocaleLowerCase('tr-TR');
  return (
    s.name.toLocaleLowerCase('tr-TR').includes(ql) ||
    (s.headline || '').toLocaleLowerCase('tr-TR').includes(ql)
  );
}

type Props = {
  open: boolean;
  postId: string;
  supportCount: number;
  onClose: () => void;
};

export function PostSupportersList({ open, postId, supportCount, onClose }: Props) {
  const [items, setItems] = useState<PostSupporter[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [matchTotal, setMatchTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');

  useEffect(() => {
    if (!open) {
      setSearch('');
      setDebouncedQ('');
      return;
    }
    const t = setTimeout(() => setDebouncedQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [open, search]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setItems([]);
    setCursor(null);
    setMatchTotal(null);
    setError(false);
    setLoading(true);
    const q = debouncedQ || undefined;
    api
      .getPostSupporters(postId, { limit: INITIAL_LIMIT, q })
      .then((res) => {
        if (!cancelled) {
          setItems(res.items);
          setCursor(res.nextCursor);
          setMatchTotal(res.total ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, postId, debouncedQ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const loadMore = () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    const q = debouncedQ || undefined;
    api
      .getPostSupporters(postId, { limit: MORE_LIMIT, cursor, q })
      .then((res) => {
        setItems((prev) => [...prev, ...res.items]);
        setCursor(res.nextCursor);
        if (res.total != null) setMatchTotal(res.total);
      })
      .catch(() => setError(true))
      .finally(() => setLoadingMore(false));
  };

  const qLower = debouncedQ.toLocaleLowerCase('tr-TR');
  const visibleItems = useMemo(
    () => (qLower ? items.filter((s) => supporterMatches(s, qLower)) : items),
    [items, qLower],
  );
  const searchPending = search.trim() !== debouncedQ;

  if (!open || typeof document === 'undefined') return null;

  const subtitle =
    supportCount === 1 ? '1 kişi destek oldu' : `${supportCount.toLocaleString('tr-TR')} kişi destek oldu`;

  return createPortal(
    <div
      className="fixed inset-0 isolate z-[9999] flex items-end justify-center bg-black/65 p-0 sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-labelledby="supporters-title"
        className="relative z-10 flex max-h-[88vh] min-h-[min(42vh,22rem)] w-full max-w-lg flex-col rounded-t-xl bg-white shadow-pop ring-1 ring-black/10 sm:min-h-0 sm:max-h-[85vh] sm:rounded-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-2 border-b px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 id="supporters-title" className="m-0 text-base font-semibold text-ink">
              Destek olanlar
            </h2>
            <p className="mb-0 mt-0.5 text-xs text-muted">{subtitle}</p>
          </div>
          <button type="button" className="rounded p-1.5 text-muted hover:bg-black/5" aria-label="Kapat" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="border-b px-3 py-2">
          <label className="flex h-9 items-center gap-2 rounded-full bg-[#edf3f8] px-3 text-muted focus-within:ring-2 focus-within:ring-brand">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="İsim veya tanıtımda ara…"
              aria-label="Destekçilerde ara"
              className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-0 placeholder:text-muted"
            />
          </label>
          {debouncedQ && !loading && !searchPending ? (
            <p className="mb-0 mt-1.5 text-[11px] text-muted">
              {matchTotal != null
                ? `${matchTotal} eşleşme${matchTotal > visibleItems.length ? ` · ${visibleItems.length} gösteriliyor` : ''}`
                : `${visibleItems.length} eşleşme (yüklenen kayıtlar içinde)`}
            </p>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 [scrollbar-width:thin]">
          {loading || searchPending ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : error && !items.length ? (
            <p role="alert" className="py-6 text-center text-sm text-danger">
              Liste yüklenemedi.
            </p>
          ) : !visibleItems.length ? (
            <p className="py-6 text-center text-sm text-muted">
              {debouncedQ ? 'Aramanızla eşleşen destekçi yok.' : 'Henüz kayıtlı destek yok.'}
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {visibleItems.map((s) => (
                <li key={s.id}>
                  <Link
                    href={userHref(s.id)}
                    className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-black/[0.04]"
                    onClick={onClose}
                  >
                    <Avatar name={s.name} src={s.avatar} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-ink">{s.name}</div>
                      {s.headline ? <div className="truncate text-xs text-muted">{s.headline}</div> : null}
                      <div className="text-[11px] text-muted">{timeAgo(s.supportedAt)} destek oldu</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cursor && !loading && !searchPending ? (
          <div className="border-t px-4 py-3">
            <Button type="button" variant="outline" className="w-full" disabled={loadingMore} onClick={loadMore}>
              {loadingMore ? 'Yükleniyor…' : 'Daha fazla göster'}
            </Button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}