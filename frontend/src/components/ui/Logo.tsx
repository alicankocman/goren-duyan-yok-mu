import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/** Marka logosu (ikon + yazı); `large` giriş sayfasında kullanılır */
export function Logo({ large = false, className }: { large?: boolean; className?: string }) {
  const iconClass = large ? 'size-14 sm:size-16' : 'size-8 sm:size-9';

  return (
    <Link
      href="/"
      className={cn(
        'group inline-flex max-w-[min(100%,12rem)] shrink-0 items-center gap-2 rounded-md hover:no-underline sm:max-w-none',
        large && 'max-w-none gap-3.5',
        className,
      )}
      aria-label="Gören Duyan Yok Mu? ana sayfa"
    >
      <Image
        src="/logo-icon.webp"
        alt=""
        width={48}
        height={48}
        priority={large}
        quality={95}
        className={cn('shrink-0 object-contain', iconClass)}
      />
      <span
        className={cn(
          'min-w-0 leading-[1.08]',
          large ? 'flex flex-col' : 'hidden min-[400px]:block',
        )}
      >
        <span
          className={cn(
            'block font-semibold tracking-tight text-ink',
            large ? 'text-xl sm:text-2xl' : 'text-xs sm:text-[13px]',
          )}
        >
          Gören Duyan
        </span>
        <span
          className={cn(
            'block font-bold text-brand',
            large ? 'text-2xl sm:text-[1.75rem]' : 'text-sm sm:text-[15px]',
          )}
        >
          Yok Mu?
        </span>
      </span>
    </Link>
  );
}