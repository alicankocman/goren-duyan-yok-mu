'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Avatar } from './ui/Avatar';
import { buttonClass } from './ui/Button';
import { Icon } from './ui/Icon';
import { Logo } from './ui/Logo';

const navItem =
  'relative flex min-w-14 md:min-w-20 flex-col items-center justify-center text-xs text-muted hover:text-ink hover:no-underline';
const navActive = "text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-ink after:content-['']";
const navLabel = 'hidden md:inline';
const dropdownLink = 'block w-full rounded p-2 text-left text-sm text-muted hover:bg-black/5 hover:text-ink';

export default function Navbar({ onCreate }: { onCreate: () => void }) {
  const { user, profile, signOut } = useAuth();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState(params.get('q') || '');
  const [unread, setUnread] = useState(0);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const name = profile?.name || user?.name || '?';

  // Filtre çipinden arama temizlenince ya da geri tuşunda kutu da güncellensin
  const urlQ = params.get('q') || '';
  useEffect(() => {
    setQ(urlQ);
  }, [urlQ]);

  useEffect(() => {
    setMenu(false);
  }, [pathname]);

  useEffect(() => {
    if (!user) return;
    const load = () => api.getNotifications().then((r) => setUnread(r.unread)).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [user]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Ana sayfadaysa seçili şehir/kategori filtreleri korunur
    const n = new URLSearchParams(pathname === '/' ? params.toString() : '');
    if (q.trim()) n.set('q', q.trim());
    else n.delete('q');
    const qs = n.toString();
    router.push(qs ? `/?${qs}` : '/');
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white">
      <div className="mx-auto flex h-[52px] max-w-[1128px] items-center gap-2 px-3 md:gap-3 md:px-6">
        <Logo />
        <form
          onSubmit={submit}
          role="search"
          className="flex h-[34px] min-w-0 flex-1 items-center gap-2 rounded bg-[#edf3f8] px-2.5 text-muted focus-within:ring-2 focus-within:ring-ink sm:min-w-[8rem] md:ml-1 md:w-64 md:flex-none md:transition-[width] md:focus-within:w-80 lg:w-72 lg:focus-within:w-96"
        >
          <Icon name="search" size={16} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kedi, plaka, cüzdan, semt ara…"
            aria-label="Ara"
            className="w-full bg-transparent text-ink outline-0"
          />
        </form>

        <nav className="flex h-full items-stretch md:ml-auto">
          <Link href="/" className={cn(navItem, pathname === '/' && navActive)} aria-label="Ana Sayfa">
            <Icon name="home" />
            <span className={navLabel}>Ana Sayfa</span>
          </Link>
          <button type="button" className={navItem} onClick={onCreate} aria-label="İlan Ver">
            <Icon name="plus" />
            <span className={navLabel}>İlan Ver</span>
          </button>
          {user && (
            <Link href="/bildirimler/" className={cn(navItem, pathname.startsWith('/bildirimler') && navActive)} onClick={() => setUnread(0)} aria-label={unread > 0 ? `Bildirimler, ${unread} okunmamış` : 'Bildirimler'}>
              <span className="relative inline-flex">
                <Icon name="bell" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-2 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-danger px-1 text-[11px] font-semibold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </span>
              <span className={navLabel}>Bildirimler</span>
            </Link>
          )}
          {user ? (
            <div className={cn(navItem, 'ml-1 border-l')} ref={menuRef}>
              <button type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="Hesap menüsü" className="flex flex-col items-center gap-0.5 text-xs text-muted">
                <Avatar name={name} src={profile?.avatar} size={24} />
                <span className={navLabel}>Ben ▾</span>
              </button>
              {menu && (
                <div className="absolute top-[calc(100%+4px)] right-0 z-[60] w-66 rounded-[8px_0_8px_8px] bg-white p-3 text-left text-ink shadow-pop">
                  <div className="mb-1 flex items-center gap-2 text-sm">
                    <Avatar name={name} src={profile?.avatar} size={52} />
                    <div>
                      <b>{name}</b>
                      <p className="text-muted">{profile?.headline || user.email}</p>
                    </div>
                  </div>
                  <Link className={buttonClass({ variant: 'outline', block: true, className: 'mt-2' })} href="/profil/" onClick={() => setMenu(false)}>
                    Profili görüntüle
                  </Link>
                  <hr className="my-2 border-line" />
                  <button
                    type="button"
                    className={cn(dropdownLink, 'hover:text-danger')}
                    onClick={() => {
                      signOut();
                      setMenu(false);
                      router.push('/');
                    }}
                  >
                    Oturumu kapat
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/giris/" className={buttonClass({ variant: 'outline', className: 'ml-3 self-center text-sm!' })}>
              Giriş yap
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}