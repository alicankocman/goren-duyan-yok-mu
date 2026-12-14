'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import PostCard from '@/components/PostCard';
import { useShell } from '@/components/Shell';
import { CategoryNav, ProfileCard, RightRail } from '@/components/Sidebars';
import { Avatar } from '@/components/ui/Avatar';
import { Button, buttonClass } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PageLayout } from '@/components/ui/PageLayout';
import { SelectMenu } from '@/components/ui/SelectMenu';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { CATEGORIES, categoryOf, CITIES } from '@/lib/config';
import type { Post } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function FeedPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { openCreate, feedVersion } = useShell();
  const { user, profile } = useAuth();

  const filters = {
    category: params.get('category') || '',
    type: params.get('type') || '',
    city: params.get('city') || '',
    status: params.get('status') || '',
    q: params.get('q') || '',
  };
  const key = JSON.stringify(filters);
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filtre hızlı değişince eski yanıt yeni listenin üstüne yazmasın
  const requestId = useRef(0);

  const load = useCallback(
    async (append: boolean, cur?: string) => {
      const id = ++requestId.current;
      setLoading(true);
      setError('');
      if (!append) {
        setPosts([]);
        setCursor(null);
      }
      try {
        const r = await api.listPosts({ ...(JSON.parse(key) as typeof filters), limit: 10, cursor: append ? cur : undefined });
        if (id !== requestId.current) return;
        setPosts((p) => (append ? [...p, ...r.items] : r.items));
        setCursor(r.nextCursor);
      } catch (e) {
        if (id !== requestId.current) return;
        setError(e instanceof Error ? e.message : 'Bir hata oluştu');
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [key],
  );

  useEffect(() => {
    load(false);
  }, [load, feedVersion]);

  const setFilter = (k: string, v: string) => {
    const n = new URLSearchParams(params.toString());
    if (v) n.set(k, v);
    else n.delete(k);
    const qs = n.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const pill = (on: boolean) =>
    cn(
      'rounded-full px-3 py-1 font-semibold',
      on ? 'bg-success text-white' : 'bg-white text-muted ring-1 ring-black/50 ring-inset hover:bg-black/5 hover:ring-2 hover:ring-black/60',
    );
  const activeChip = 'inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-dark ring-1 ring-brand ring-inset';

  return (
    <PageLayout
      left={<><ProfileCard /><CategoryNav active={filters.category} onPick={(c) => setFilter('category', c)} /></>}
      right={<RightRail />}
    >
      <Card className="px-4 pt-3 pb-1">
        <div className="flex gap-2">
          <Avatar name={profile?.name || user?.name || 'Misafir'} src={profile?.avatar} size={48} />
          <button type="button" className="min-h-12 flex-1 rounded-[35px] px-4 text-left font-semibold text-muted ring-1 ring-black/60 ring-inset hover:bg-black/5" onClick={() => openCreate()}>
            Neyi kaybettin ya da ne buldun?
          </button>
        </div>
        <div className="mt-1 flex justify-around">
          {[
            ['😢', 'Kayıp ilanı', () => openCreate('kayip')],
            ['🙌', 'Buldum ilanı', () => openCreate('bulundu')],
          ].map(([icon, label, fn]) => (
            <button key={label as string} type="button" className="flex items-center gap-2 rounded px-2 py-3 font-semibold text-muted hover:bg-black/5" onClick={fn as () => void}>
              <span className="text-lg">{icon as string}</span> {label as string}
            </button>
          ))}
          <button type="button" className="flex items-center gap-2 rounded px-2 py-3 font-semibold text-muted hover:bg-black/5" onClick={() => openCreate()}>
            <Icon name="photo" size={20} className="text-brand" /> Fotoğraf
          </button>
        </div>
      </Card>

      <div className="mt-1 mb-2 flex flex-wrap items-center gap-2 px-3 md:px-0">
        <div className="flex gap-1.5">
          {([['', 'Tümü'], ['kayip', 'Kayıplar'], ['bulundu', 'Bulunanlar']] as const).map(([v, l]) => (
            <button key={v} type="button" className={pill(filters.type === v)} aria-pressed={filters.type === v} onClick={() => setFilter('type', v)}>{l}</button>
          ))}
        </div>
        <SelectMenu
          className="md:hidden"
          value={filters.category}
          onChange={(v) => setFilter('category', v)}
          placeholder="Tüm kategoriler"
          aria-label="Kategori filtresi"
          options={[
            { value: '', label: 'Tüm kategoriler' },
            ...CATEGORIES.map((c) => ({ value: c.id, label: `${c.icon} ${c.label}` })),
          ]}
        />
        <SelectMenu
          className="md:ml-auto max-w-[9.5rem]"
          value={filters.city}
          onChange={(v) => setFilter('city', v)}
          placeholder="Tüm şehirler"
          aria-label="Şehir filtresi"
          searchable
          searchPlaceholder="Şehir ara…"
          panelClassName="w-56"
          options={[{ value: '', label: 'Tüm şehirler' }, ...CITIES.map((c) => ({ value: c, label: c }))]}
        />
        <SelectMenu
          value={filters.status}
          onChange={(v) => setFilter('status', v)}
          placeholder="Her durum"
          aria-label="Durum filtresi"
          options={[
            { value: '', label: 'Her durum' },
            { value: 'aktif', label: 'Aktif' },
            { value: 'cozuldu', label: 'Çözüldü' },
          ]}
        />
      </div>

      {(filters.q || filters.category) && (
        <div className="mb-2 flex gap-1.5 px-3 text-xs md:px-0">
          {filters.q && <span className={activeChip}>“{filters.q}” <button type="button" className="ml-1 font-bold" onClick={() => setFilter('q', '')} aria-label="Aramayı temizle">×</button></span>}
          {filters.category && (
            <span className={activeChip}>
              {categoryOf(filters.category).icon} {categoryOf(filters.category).label}{' '}
              <button type="button" className="ml-1 font-bold" onClick={() => setFilter('category', '')} aria-label="Kategoriyi temizle">×</button>
            </span>
          )}
        </div>
      )}

      {error && (
        <Card className="px-4 py-8 text-center">
          <p role="alert" className="m-0 text-danger">{error}</p>
          <Button className="mt-3" onClick={() => load(posts.length > 0 && !!cursor, cursor ?? undefined)}>Tekrar dene</Button>
        </Card>
      )}
      <div className="flex flex-col gap-2.5 pb-2">
        {posts.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            className="mb-0!"
            onDelete={(id) => setPosts((ps) => ps.filter((x) => x.id !== id))}
          />
        ))}
      </div>
      {loading && <Spinner />}
      {!loading && !posts.length && !error && (
        <Card className="px-4 py-8 text-center">
          <div className="text-[40px]">🔍</div>
          <h3 className="mt-2 mb-1 font-semibold">Bu kriterlere uygun ilan yok</h3>
          <p className="m-0 text-muted">Filtreleri değiştirmeyi deneyin ya da ilk ilanı siz verin.</p>
          <Button className="mt-3" onClick={() => openCreate()}>İlan ver</Button>
        </Card>
      )}
      {!loading && cursor && (
        <button type="button" className={buttonClass({ variant: 'outline', block: true, className: 'mt-2 mb-6' })} onClick={() => load(true, cursor)}>
          Daha fazla göster
        </button>
      )}
    </PageLayout>
  );
}
