import { cn } from '@/lib/utils';

const COLORS = ['#0a66c2', '#057642', '#b24020', '#8f5849', '#5f4b8b', '#c37d16', '#1f6f8b'];

interface AvatarProps {
  name?: string;
  src?: string;
  size?: number;
  /** Profil kartı gibi yerlerde beyaz çerçeve */
  ring?: boolean;
  className?: string;
}

export function Avatar({ name = '?', src, size = 48, ring = false, className }: AvatarProps) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toLocaleUpperCase('tr-TR');
  const color = COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const style = { width: size, height: size, fontSize: size * 0.38 };
  const base = cn('inline-flex shrink-0 items-center justify-center rounded-full object-cover font-semibold tracking-wide text-white', ring && 'box-content border-4 border-white', className);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={base} src={src} alt={name} style={style} />;
  }
  return <span className={base} style={{ ...style, background: color }} aria-label={name}>{initials}</span>;
}
