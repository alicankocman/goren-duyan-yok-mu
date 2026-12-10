/** Koşullu class birleştirici (clsx benzeri, bağımlılıksız) */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'şimdi';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} dk`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} sa`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} g`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w} hf`;
  return new Date(iso).toLocaleDateString('tr-TR');
}

export const formatDate = (iso?: string): string =>
  iso ? new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

export const formatMoney = (n: number): string =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(n);

/*
 * Site statik olarak (S3 + CloudFront) yayinlandigi icin dinamik yol parametresi yerine
 * sorgu parametresi kullanilir: /ilan/?id=abc  ve  /kullanici/?id=abc
 */
export const postHref = (id: string): string => `/ilan/?id=${encodeURIComponent(id)}`;
export const userHref = (id: string): string => `/kullanici/?id=${encodeURIComponent(id)}`;

/** Giriş sonrası yönlendirme adresinin yalnızca site içi olmasını sağlar */
export const safeNext = (next: string | null | undefined): string =>
  next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
