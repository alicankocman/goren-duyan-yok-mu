'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useShell } from '@/components/Shell';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { CATEGORIES, DEMO_MODE } from '@/lib/config';
import type { Stats } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Avatar } from './ui/Avatar';
import { buttonClass } from './ui/Button';
import { Card } from './ui/Card';
import { Icon } from './ui/Icon';

const profileCoverStrip = 'relative h-[4.25rem] overflow-hidden';
const profileCoverFallback = 'bg-linear-to-br from-[#8aa6c8] via-[#4a7ab8] to-brand';

/** Sol kartta bio: tek satır önizleme; tam metin profil sayfasında */
function bioPreviewLine(bio: string) {
  const line = bio.split(/\r?\n/).map((s) => s.trim()).find(Boolean) ?? bio.trim();
  return line.replace(/\s+/g, ' ');
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <p className="min-w-0 flex-1 py-2.5 text-center">
      <span className="block text-lg font-semibold tabular-nums leading-none text-brand">{value}</span>
      <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</span>
    </p>
  );
}

export function ProfileCard() {
  const { user, profile } = useAuth();
  const { openCreate, statsVersion } = useShell();
  const [myCounts, setMyCounts] = useState<{ total: number; active: number; support: number } | null>(null);

  useEffect(() => {
    if (!user) {
      setMyCounts(null);
      return;
    }
    let cancelled = false;
    api
      .getMe()
      .then(({ posts }) => {
        if (cancelled) return;
        setMyCounts({
          total: posts.length,
          active: posts.filter((p) => p.status === 'aktif').length,
          support: posts.reduce((sum, p) => sum + (p.supportCount || 0), 0),
        });
      })
      .catch(() => {
        if (!cancelled) setMyCounts(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user, statsVersion]);

  if (!user) {
    return (
      <Card className="overflow-hidden text-center">
        <div className={cn(profileCoverStrip, profileCoverFallback)} />
        <div className="px-4 pb-4 pt-4">
          <p className="mb-2 text-2xl" aria-hidden>🔍</p>
          <h3 className="mb-1 text-[15px] font-semibold">Kaybettiğin bir şey mi var?</h3>
          <p className="mb-3 text-xs leading-relaxed text-muted">
            Ücretsiz üye ol, ilanını paylaş; topluluk senin için de baksın.
          </p>
          <Link href="/kayit/" className={buttonClass({ block: true })}>Hemen üye ol</Link>
          <Link href="/giris/" className={buttonClass({ variant: 'outline', block: true, className: 'mt-2' })}>Giriş yap</Link>
        </div>
      </Card>
    );
  }

  const name = profile?.name || user.name || '';
  const headline = profile?.headline?.trim();
  const bio = profile?.bio?.trim();
  const ilanLabel = myCounts === null ? '…' : String(myCounts.total);
  const aktifLabel = myCounts === null ? '…' : String(myCounts.active);
  const destekLabel = myCounts === null ? '…' : String(myCounts.support);

  return (
    <Card className="w-full min-w-0 overflow-hidden text-center">
      <div className={cn(profileCoverStrip, !profile?.cover && profileCoverFallback)}>
        {profile?.cover ? (
          <img src={profile.cover} alt="" className="absolute inset-0 z-0 size-full object-cover" />
        ) : null}
      </div>
      <div className="relative z-10 min-w-0 border-b border-line bg-white px-3 pb-3">
        <Link href="/profil/" className="-mt-[2.35rem] mb-1.5 inline-block hover:no-underline">
          <Avatar name={name} src={profile?.avatar} size={74} ring />
        </Link>
        <Link href="/profil/" className="block truncate text-[15px] font-semibold leading-snug hover:underline">
          {name}
        </Link>
        {headline ? (
          <p className="mx-auto mt-1 max-w-full truncate px-0.5 text-xs text-muted">{headline}</p>
        ) : (
          <Link href="/profil/" className="mt-1 inline-block text-xs font-semibold text-brand hover:underline">
            Tanıtım ekle
          </Link>
        )}
        {profile?.city && (
          <p className="mt-1.5 flex items-center justify-center gap-0.5 text-xs text-muted">
            <Icon name="pin" size={12} className="shrink-0" />
            <span className="truncate">{profile.city}</span>
          </p>
        )}
        {bio && (
          <Link
            href="/profil/"
            title={bio}
            className="mx-auto mt-2 block max-w-full rounded-md bg-[#eef3f8] px-2 py-1.5 text-[11px] leading-tight text-muted hover:bg-[#e3ecf5] hover:no-underline"
          >
            <span className="block truncate">{bioPreviewLine(bio)}</span>
            {(bio.includes('\n') || bio.length > 48) && (
              <span className="mt-0.5 block text-[10px] font-semibold text-brand">Profilde oku →</span>
            )}
          </Link>
        )}
      </div>
      <div className="flex divide-x divide-line border-b border-line">
        <MiniStat label="İlan" value={ilanLabel} />
        <MiniStat label="Aktif" value={aktifLabel} />
        <MiniStat label="Destek" value={destekLabel} />
      </div>
      <div className="grid grid-cols-2 divide-x divide-line">
        <Link
          href="/profil/"
          className="py-2.5 text-xs font-semibold text-muted hover:bg-black/[0.04] hover:no-underline"
        >
          İlanlarım
        </Link>
        <button
          type="button"
          className="py-2.5 text-xs font-semibold text-brand hover:bg-brand-soft"
          onClick={() => openCreate()}
        >
          + İlan ver
        </button>
      </div>
    </Card>
  );
}

export function CategoryNav({ active, onPick }: { active: string; onPick: (id: string) => void }) {
  const item = (on: boolean) =>
    cn(
      'block w-full border-l-[3px] px-3 py-1.5 text-left text-sm font-semibold',
      on ? 'border-brand bg-brand-soft text-brand' : 'border-transparent text-muted hover:bg-black/5 hover:text-ink',
    );
  return (
    <Card className="overflow-hidden py-1">
      <h4 className="mx-3 mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Kategoriler</h4>
      <button type="button" className={item(!active)} onClick={() => onPick('')}>🔎 Tümü</button>
      {CATEGORIES.map((c) => (
        <button type="button" key={c.id} className={item(active === c.id)} onClick={() => onPick(c.id)}>{c.icon} {c.label}</button>
      ))}
    </Card>
  );
}

const rail = 'px-4 py-3';
const railTitle = 'mb-2 text-base font-semibold';

/** API'den gelen bozuk sayaçlari ekranda yumusatir; kaynak backend /stats yanitidir. */
function safeStats(s: Stats): Stats {
  const n = (v: number) => Math.max(0, Number.isFinite(v) ? v : 0);
  const total = n(s.total);
  const resolved = Math.min(n(s.resolved), total);
  const active = Math.min(n(s.active), total - resolved);
  return { total, active, resolved };
}

export function RightRail() {
  const { statsVersion } = useShell();
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .getStats()
      .then((s) => {
        if (!cancelled) setStats(safeStats(s));
      })
      .catch(() => {
        if (!cancelled) setStats(null);
      });
    return () => {
      cancelled = true;
    };
  }, [statsVersion]);
  return (
    <>
      <Card className={rail}>
        <h4 className={railTitle}>Rakamlarla</h4>
        <ul className="m-0 grid list-none grid-cols-3 gap-1.5 p-0 text-center">
          <li className="rounded-md bg-brand-soft/70 px-1 py-2">
            <b className="block text-[21px] tabular-nums text-brand">{stats?.active ?? '–'}</b>
            <span className="text-[11px] text-muted">aktif</span>
          </li>
          <li className="rounded-md bg-success-soft px-1 py-2">
            <b className="block text-[21px] tabular-nums text-success">{stats?.resolved ?? '–'}</b>
            <span className="text-[11px] text-muted">çözülen</span>
          </li>
          <li className="rounded-md bg-brand-soft/40 px-1 py-2">
            <b className="block text-[21px] tabular-nums text-brand">{stats?.total ?? '–'}</b>
            <span className="text-[11px] text-muted">toplam</span>
          </li>
        </ul>
      </Card>
      <Card className={rail}>
        <h4 className={railTitle}>Nasıl çalışır?</h4>
        <ol className="m-0 list-decimal pl-[18px] text-[13px] [&>li]:mb-1.5">
          <li><b>İlanını ver.</b> Fotoğraf, yer ve ayırt edici özellikleri ekle.</li>
          <li><b>Destek topla.</b> İlanı paylaşanlar daha çok kişiye ulaştırır.</li>
          <li><b>“Gördüm!” ihbarı al.</b> Gören kişiler yer bilgisiyle sana haber verir.</li>
          <li><b>Kavuşunca kapat.</b> İlanı “bulundu” olarak işaretle.</li>
        </ol>
      </Card>
      <Card className={rail}>
        <h4 className={railTitle}>🛡️ Güvenlik ipuçları</h4>
        <p className="m-0 text-xs text-muted">Ödül karşılığı önceden para istenirse ödemeyin. Teslimatı kalabalık ve aydınlık bir yerde yapın. Çalıntı araçları mutlaka 112&apos;ye bildirin.</p>
      </Card>
      {DEMO_MODE && (
        <p className="my-2 rounded-md bg-warn-soft px-3 py-2 text-xs text-warn">
          Demo modu: veriler yalnızca bu tarayıcıda saklanıyor. AWS&apos;ye bağlamak için README&apos;ye bakın.
        </p>
      )}
      <footer className="p-3 text-center text-xs text-muted">Gören Duyan Yok Mu? © {new Date().getFullYear()}</footer>
    </>
  );
}
