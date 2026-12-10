import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'outline' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-black/10 disabled:text-black/30',
  outline: 'text-brand ring-1 ring-inset ring-brand hover:bg-brand-soft hover:ring-2',
  ghost: 'text-muted hover:bg-black/5',
};
const sizes: Record<Size, string> = {
  sm: 'min-h-7 px-3 py-0.5 text-sm',
  md: 'min-h-8 px-4 py-1.5 text-base',
  lg: 'min-h-12 px-4 py-1.5 text-base',
};

interface StyleOpts {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
}

/** <Link> gibi öğelere buton görünümü vermek için class üretir */
export function buttonClass({ variant = 'primary', size = 'md', block = false, className }: StyleOpts = {}): string {
  return cn(
    'items-center justify-center gap-1.5 rounded-full font-semibold transition-colors hover:no-underline disabled:cursor-default',
    block ? 'flex w-full' : 'inline-flex',
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({ variant, size, block, className, type = 'button', ...rest }: StyleOpts & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass({ variant, size, block, className })} {...rest} />;
}

/** Yuvarlak, yalnızca ikonlu buton */
export const iconBtnClass = 'inline-flex items-center gap-1.5 rounded-full p-2 text-muted hover:bg-black/5 hover:text-ink';
/** Mavi, altı çizgili metin butonu */
export const linkBtnClass = 'font-semibold text-brand hover:underline';
