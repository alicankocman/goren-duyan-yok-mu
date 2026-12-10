'use client';

import { createContext, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import type { PostType } from '@/lib/types';
import { postHref } from '@/lib/utils';
import Navbar from './Navbar';
import CreatePostModal from './CreatePostModal';

interface ShellValue {
  /** İlan oluşturma penceresini açar; giriş yapılmamışsa giriş sayfasına yönlendirir */
  openCreate: (type?: PostType) => void;
  /** Yeni ilan eklenince artar; akış bunu izleyip yeniden yüklenir */
  feedVersion: number;
}

const ShellContext = createContext<ShellValue | null>(null);

export function useShell(): ShellValue {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error('useShell yalnızca <Shell> içinde kullanılabilir');
  return ctx;
}

export default function Shell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [modal, setModal] = useState<{ type?: PostType } | null>(null);
  const [feedVersion, setFeedVersion] = useState(0);

  const openCreate = useCallback(
    (type?: PostType) => {
      if (!user) return router.push(`/giris/?next=${encodeURIComponent(pathname || '/')}`);
      setModal({ type });
    },
    [user, router, pathname],
  );

  const value = useMemo(() => ({ openCreate, feedVersion }), [openCreate, feedVersion]);

  return (
    <ShellContext.Provider value={value}>
      {/* Navbar arama kutusu için useSearchParams kullanır; statik dışa aktarımda Suspense gerekir */}
      <Suspense fallback={<div className="h-[52px] border-b bg-white" />}>
        <Navbar onCreate={() => openCreate()} />
      </Suspense>
      {children}
      {modal && (
        <CreatePostModal
          initialType={modal.type}
          onClose={() => setModal(null)}
          onCreated={(p) => {
            setFeedVersion((v) => v + 1);
            router.push(postHref(p.id));
          }}
        />
      )}
    </ShellContext.Provider>
  );
}
