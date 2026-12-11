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

export function ProfileCard() {
  const { user, profile } = useAuth();
  if (!user) {
    return (
      <Card className="overflow-hidden text-center">
        <div className="h-14 bg-linear-to-br from-[#a0b4b7] via-[#6e98c2] to-brand" />
        <div className="px-3 pt-4 pb-4">
          <h3 className="mb-1 text-base font-semibold">Kaybettiğin bir şey mi var?</h3>
          <p className="my-1 text-xs text-muted">Ücretsiz üye ol, ilanını paylaş; binlerce göz senin için baksın.</p>
          <Link href="/kayit/" className={buttonClass({ block: true, className: 'mt-2' })}>Hemen üye ol</Link>
          <Link href="/giris/" className={buttonClass({ variant: 'outline', block: true, className: 'mt-2' })}>Giriş yap</Link>
        </div>
      </Card>
    );
  }
  const name = profile?.name || user.name || '';
  return (
    <Card className="overflow-hidden text-center">
      <div className="h-14 bg-linear-to-br from-[#a0b4b7] via-[#6e98c2] to-brand" />
      <div className="border-b px-3 pb-4">
        <Link href="/profil/" className="-mt-9.5 mb-2 inline-block"><Avatar name={name} src={profile?.avatar} size={72} ring /></Link>
        <Link href="/profil/" className="block text-base font-semibold">{name}</Link>
        <p className="my-1 text-xs text-muted">{profile?.headline || 'Profiline kısa bir açıklama ekle'}</p>
        {profile?.city && <p className="my-1 text-xs text-muted"><Icon name="pin" size={12} /> {profile.city}</p>}
      </div>
      <Link href="/profil/" className="flex justify-between p-3 text-xs font-semibold text-muted hover:bg-black/5 hover:no-underline">
        <span>İlanlarım</span><span className="text-brand">→</span>
      </Link>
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
    <Card className="py-2">
      <h4 className="mx-3 mt-1 mb-2 text-xs font-semibold text-muted">Kategoriler</h4>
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
        <h4 className={railTitle}>Gören Duyan Yok Mu? rakamlarla</h4>
        <ul className="m-0 grid list-none grid-cols-3 p-0 text-center">
          <li><b className="block text-[22px] text-brand">{stats?.active ?? '–'}</b><span className="text-xs text-muted">aktif ilan</span></li>
          <li><b className="block text-[22px] text-success">{stats?.resolved ?? '–'}</b><span className="text-xs text-muted">mutlu son 🎉</span></li>
          <li><b className="block text-[22px] text-brand">{stats?.total ?? '–'}</b><span className="text-xs text-muted">toplam ilan</span></li>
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
        <p className="m-0 text-xs text-muted">Ödül karşılığı önceden para istenirse ödemeyin. Teslimatı kalabalık ve aydınlık bir yerde yapın. Çalıntı araçları mutlaka 155&apos;e bildirin.</p>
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
