'use client';

import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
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
  'relative flex h-full w-11 shrink-0 flex-col items-center justify-center gap-0.5 pb-0.5 text-xs text-muted hover:text-ink hover:no-underline md:min-w-[4.5rem] md:w-auto md:px-1';
const navActive =
  "text-ink after:pointer-events-none after:absolute after:bottom-0 after:left-1/2 after:h-0.5 after:w-11 after:-translate-x-1/2 after:bg-ink after:content-[''] md:after:w-[calc(100%-0.5rem)]";
const navLabel = 'hidden md:inline';
const searchForm =
  'flex h-[34px] min-w-0 items-center gap-2 rounded bg-[#edf3f8] px-2.5 text-muted focus-within:ring-2 focus-within:ring-ink md:ml-1 md:w-64 md:flex-none md:transition-[width] md:focus-within:w-80 lg:w-72 lg:focus-within:w-96';
const dropdownLink = 'block w-full rounded p-2 text-left text-sm text-muted hover:bg-black/5 hover:text-ink';

function SearchField({
  q,
  setQ,
  onSubmit,
  className,
  inputRef,
}: {
  q: string;
  setQ: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  className?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  return (
    <form onSubmit={onSubmit} role="search" className={cn(searchForm, className)}>
      <Icon name="search" size={16} className="shrink-0" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Kedi, plaka, cüzdan, semt ara…"
        aria-label="Ara"
        className="min-w-0 flex-1 bg-transparent text-ink outline-0"
      />
    </form>
  );
}

export default function Navbar({ onCreate }: { onCreate: () => void }) {
  const { user, profile, signOut } = useAuth();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState(params.get('q') || '');
  const [unread, setUnread] = useState(0);
  const [menu, setMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const name = profile?.name || user?.name || '?';

  const urlQ = params.get('q') || '';
  useEffect(() => {
    setQ(urlQ);
  }, [urlQ]);

  useEffect(() => {
    setMenu(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!searchOpen) return;
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [searchOpen]);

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
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenu(false);
      setSearchOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = new URLSearchParams(pathname === '/' ? params.toString() : '');
    if (q.trim()) n.set('q', q.trim());
    else n.delete('q');
    const qs = n.toString();
    router.push(qs ? `/?${qs}` : '/');
    setSearchOpen(false);
  };

  const openSearch = () => {
    setMenu(false);
    setSearchOpen(true);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white">
      <div className="mx-auto max-w-[1128px] px-3 md:px-6">
        {/* Mobil: arama açıkken tek satır arama çubuğu */}
        {searchOpen && (
          <div className="flex h-[52px] items-center gap-1 md:hidden">
            <button
              type="button"
              className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-black/5"
              aria-label="Aramayı kapat"
              onClick={() => setSearchOpen(false)}
            >
              <Icon name="close" size={22} />
            </button>
            <SearchField q={q} setQ={setQ} onSubmit={submit} className="flex-1" inputRef={searchInputRef} />
          </div>
        )}

        <div className={cn('flex h-[52px] items-stretch gap-1 md:gap-3', searchOpen && 'hidden md:flex')}>
          <Logo className="shrink-0 self-center" />

          <SearchField q={q} setQ={setQ} onSubmit={submit} className="hidden self-center md:flex" />

          <nav className="ml-auto flex h-full min-h-[52px] shrink-0 items-stretch">
            <button
              type="button"
              className={cn(navItem, 'md:hidden', urlQ && 'text-brand')}
              aria-label="Ara"
              aria-expanded={searchOpen}
              onClick={openSearch}
            >
              <Icon name="search" />
            </button>
            <Link href="/" className={cn(navItem, pathname === '/' && navActive)} aria-label="Ana Sayfa">
              <Icon name="home" />
              <span className={navLabel}>Ana Sayfa</span>
            </Link>
            <button type="button" className={navItem} onClick={onCreate} aria-label="İlan Ver">
              <Icon name="plus" />
              <span className={navLabel}>İlan Ver</span>
            </button>
            {user && (
              <Link
                href="/bildirimler/"
                className={cn(navItem, pathname.startsWith('/bildirimler') && navActive)}
                onClick={() => setUnread(0)}
                aria-label={unread > 0 ? `Bildirimler, ${unread} okunmamış` : 'Bildirimler'}
              >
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
              <div className={cn(navItem, 'md:ml-1 md:border-l md:border-line')} ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenu((m) => !m)}
                  aria-expanded={menu}
                  aria-label="Hesap menüsü"
                  className="flex flex-col items-center gap-0.5 text-xs text-muted"
                >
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
                    <Link
                      className={buttonClass({ variant: 'outline', block: true, className: 'mt-2' })}
                      href="/profil/"
                      onClick={() => setMenu(false)}
                    >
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
              <Link
                href="/giris/"
                className={buttonClass({
                  variant: 'outline',
                  className: 'ml-1 max-md:h-9 max-md:px-2.5 max-md:text-xs! self-center md:ml-3',
                })}
              >
                Giriş
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}