import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PageLayoutProps {
  /** Sol sütun (profil kartı, kategoriler). Verilmezse iki sütunlu düzen kullanılır. */
  left?: ReactNode;
  /** Sağ sütun (istatistikler, ipuçları) */
  right?: ReactNode;
  /** Tek sütunlu dar düzen (hata sayfaları vb.) */
  single?: boolean;
  children: ReactNode;
}

export function PageLayout({ left, right, single = false, children }: PageLayoutProps) {
  const cols = single
    ? 'max-w-[600px] grid-cols-1'
    : left
      ? 'max-w-[1128px] grid-cols-1 md:grid-cols-[225px_minmax(0,1fr)] lg:grid-cols-[225px_minmax(0,555px)_300px]'
      : 'max-w-[1128px] grid-cols-1 lg:grid-cols-[minmax(0,804px)_300px]';
  return (
    <div className={cn('mx-auto mt-2 grid items-start gap-0 md:mt-6 md:mb-6 md:gap-6 md:px-6', cols)}>
      {left && <aside className="sticky top-[76px] hidden min-w-0 md:block">{left}</aside>}
      <main className="min-w-0">{children}</main>
      {right && !single && <aside className="sticky top-[76px] hidden lg:block">{right}</aside>}
    </div>
  );
}
