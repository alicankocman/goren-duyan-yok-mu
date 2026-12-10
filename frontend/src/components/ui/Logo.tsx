import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Marka logosu; `large` giriş sayfasında kullanılır */
export function Logo({ large = false, className }: { large?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn('flex items-center gap-2 hover:no-underline', className)} aria-label="Gören Duyan Yok Mu? ana sayfa">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/favicon.svg" alt="" width={large ? 40 : 34} height={large ? 40 : 34} />
      <span className={cn('leading-[1.1] text-brand', large ? 'text-xl' : 'hidden text-xs md:inline')}>
        Gören Duyan{large ? ' ' : <br />}
        <b className={large ? 'text-xl' : 'text-[15px]'}>Yok Mu?</b>
      </span>
    </Link>
  );
}
