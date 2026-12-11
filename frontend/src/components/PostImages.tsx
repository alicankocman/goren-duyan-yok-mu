'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { cn, postHref } from '@/lib/utils';

export type PostGalleryVariant = 'feed' | 'profile' | 'detail';

type PostImagesProps = {
  postId: string;
  title: string;
  images: string[];
  variant?: PostGalleryVariant;
  /** @deprecated variant="detail" kullan */
  full?: boolean;
};

const gridFrame = 'mt-1 grid gap-0.5 bg-line';
const multiH = 'h-[min(380px,58vw)] md:h-[380px]';
const coverClass = 'size-full object-cover object-center';

export function PostImages({ postId, title, images, variant, full = false }: PostImagesProps) {
  const total = images.length;
  if (total === 0) return null;

  const mode: PostGalleryVariant = variant ?? (full ? 'detail' : 'feed');

  if (mode === 'detail') {
    if (total === 1) return <SingleImage src={images[0]} alt={`${title} — fotoğraf`} />;
    return <DetailGallery images={images} title={title} />;
  }

  if (mode === 'profile') {
    return <ProfilePreview postId={postId} title={title} images={images} />;
  }

  return <FeedCollage postId={postId} title={title} images={images} />;
}

/** Profil ilan listesi: tek önizleme, kırpma yok; çoklu foto sayısı rozeti */
function ProfilePreview({ postId, title, images }: { postId: string; title: string; images: string[] }) {
  const href = postHref(postId);
  const n = images.length;
  return (
    <Link
      href={href}
      className="mt-1 block overflow-hidden bg-[#eef3f8] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={images[0]}
          alt={`${title} — fotoğraf 1${n > 1 ? ` (${n} fotoğraf)` : ''}`}
          loading="lazy"
          className="mx-auto block max-h-[min(440px,50vh)] w-full object-contain"
        />
        {n > 1 && (
          <span className="absolute right-3 bottom-3 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white shadow-sm">
            {n} fotoğraf · Tümünü gör
          </span>
        )}
      </div>
    </Link>
  );
}

function SingleImage({ src, alt, href }: { src: string; alt: string; href?: string }) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="mx-auto block max-h-[min(520px,70vh)] w-full object-contain"
    />
  );
  return (
    <div className="mt-1 bg-[#eef3f8]">
      {href ? (
        <Link href={href} className="block hover:no-underline">
          {img}
        </Link>
      ) : (
        img
      )}
    </div>
  );
}

/** Detay sayfası: Instagram / Facebook albümü gibi ana görünüm + küçük önizlemeler */
function DetailGallery({ images, title }: { images: string[]; title: string }) {
  const [idx, setIdx] = useState(0);
  const n = images.length;
  const alt = (i: number) => `${title} — fotoğraf ${i + 1}`;

  const step = useCallback(
    (d: number) => setIdx((i) => (i + d + n) % n),
    [n],
  );

  return (
    <div className="mt-1 overflow-hidden rounded-b-md border border-line bg-[#0f1419]">
      <div className="relative flex min-h-[240px] max-h-[min(540px,72vh)] items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={images[idx]}
          src={images[idx]}
          alt={alt(idx)}
          className="max-h-[min(540px,72vh)] w-full object-contain"
        />
        {n > 1 && (
          <>
            <button
              type="button"
              className="absolute top-1/2 left-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-xl leading-none text-white hover:bg-black/75"
              aria-label="Önceki fotoğraf"
              onClick={() => step(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-xl leading-none text-white hover:bg-black/75"
              aria-label="Sonraki fotoğraf"
              onClick={() => step(1)}
            >
              ›
            </button>
            <span className="absolute right-3 bottom-2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-semibold text-white tabular-nums">
              {idx + 1} / {n}
            </span>
          </>
        )}
      </div>
      {n > 1 && (
        <div
          className="flex gap-2 overflow-x-auto border-t border-line bg-white p-2.5 [scrollbar-width:thin]"
          role="tablist"
          aria-label="Fotoğraf seç"
        >
          {images.map((src, i) => (
            <button
              key={src.slice(-48) + i}
              type="button"
              role="tab"
              aria-selected={i === idx}
              aria-label={`Fotoğraf ${i + 1}`}
              className={cn(
                'shrink-0 overflow-hidden rounded-md ring-2 transition',
                i === idx ? 'ring-brand' : 'ring-transparent opacity-75 hover:opacity-100',
              )}
              onClick={() => setIdx(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="size-[4.25rem] object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Akış / profil: kompakt kolaj, fazlası için +N */
function FeedCollage({ postId, title, images }: { postId: string; title: string; images: string[] }) {
  const total = images.length;
  const href = postHref(postId);
  const alt = (i: number) => `${title} — fotoğraf ${i + 1}`;

  if (total === 1) {
    return <SingleImage src={images[0]} alt={alt(0)} href={href} />;
  }

  const Tile = ({ src, index, overlay }: { src: string; index: number; overlay?: number }) => {
    if (overlay != null && overlay > 0) {
      return (
        <Link
          href={href}
          className="relative block h-full min-h-0 w-full min-w-0 overflow-hidden bg-[#eef3f8] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          aria-label={`${overlay} fotoğraf daha — ilanı aç`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt(index)} loading="lazy" className={coverClass} />
          <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-2xl font-semibold text-white">
            +{overlay}
          </span>
        </Link>
      );
    }
    return (
      <Link
        href={href}
        className="block h-full min-h-0 w-full min-w-0 overflow-hidden bg-[#eef3f8] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt(index)} loading="lazy" className={coverClass} />
      </Link>
    );
  };

  if (total === 2) {
    return (
      <div className={cn(multiH, gridFrame, 'grid-cols-2 [&>*]:min-h-0')}>
        <Tile src={images[0]} index={0} />
        <Tile src={images[1]} index={1} />
      </div>
    );
  }

  if (total === 3) {
    return (
      <div
        className={cn(
          multiH,
          gridFrame,
          'grid-cols-[2fr_1fr] grid-rows-2 [&>*]:min-h-0 [&>*:first-child]:row-span-2',
        )}
      >
        <Tile src={images[0]} index={0} />
        <Tile src={images[1]} index={1} />
        <Tile src={images[2]} index={2} />
      </div>
    );
  }

  if (total === 4) {
    return (
      <div className={cn(multiH, gridFrame, 'grid-cols-2 grid-rows-2 [&>*]:min-h-0')}>
        {images.map((src, i) => (
          <Tile key={src.slice(-48) + i} src={src} index={i} />
        ))}
      </div>
    );
  }

  const extra = total - 4;
  return (
    <div className={cn(multiH, gridFrame, 'grid-cols-2 grid-rows-2 [&>*]:min-h-0')}>
      <Tile src={images[0]} index={0} />
      <Tile src={images[1]} index={1} />
      <Tile src={images[2]} index={2} />
      <Tile src={images[3]} index={3} overlay={extra} />
    </div>
  );
}