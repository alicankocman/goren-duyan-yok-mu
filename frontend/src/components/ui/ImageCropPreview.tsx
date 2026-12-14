'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { computeCoverFrame } from '@/lib/profileImageCrop';
import { cn } from '@/lib/utils';

type BaseLayout = { sw: number; sh: number; ox: number; panRange: number; frameH: number };

interface ImageCropPreviewProps {
  src: string;
  focusY: number;
  onFocusYChange: (y: number) => void;
  /** En / yükseklik (kapak 4, profil 1) */
  aspect: number;
  round?: boolean;
  sliderLabel?: string;
  className?: string;
}

export function ImageCropPreview({
  src,
  focusY,
  onFocusYChange,
  aspect,
  round = false,
  sliderLabel = 'Dikey konum',
  className,
}: ImageCropPreviewProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [base, setBase] = useState<BaseLayout | null>(null);

  const measure = useCallback((img: HTMLImageElement) => {
    const box = boxRef.current;
    if (!box) return;
    const bw = box.clientWidth;
    const bh = box.clientHeight;
    if (!bw || !bh) return;
    const frame = computeCoverFrame(img.naturalWidth, img.naturalHeight, bw, bh, 0);
    setBase({ sw: frame.sw, sh: frame.sh, ox: frame.ox, panRange: frame.panRange, frameH: bh });
  }, []);

  useEffect(() => {
    setBase(null);
  }, [src]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const img = box.querySelector('img');
    if (img?.complete && img.naturalWidth) measure(img);
    const ro = new ResizeObserver(() => {
      if (img?.complete && img.naturalWidth) measure(img);
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [src, measure]);

  const oy = base ? (base.frameH - base.sh) * (focusY / 100) : 0;
  const canPan = base && base.panRange > 2;

  return (
    <div className={className}>
      <div
        ref={boxRef}
        className={cn(
          'relative w-full overflow-hidden bg-[#eef3f8]',
          round ? 'rounded-full' : 'rounded-lg border border-black/10',
        )}
        style={{ aspectRatio: String(aspect) }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={src}
          src={src}
          alt=""
          draggable={false}
          className="absolute max-w-none select-none"
          onLoad={(e) => measure(e.currentTarget)}
          style={
            base
              ? { width: base.sw, height: base.sh, left: base.ox, top: oy }
              : { inset: 0, width: '100%', height: '100%', objectFit: 'cover' }
          }
        />
      </div>
      {canPan ? (
        <label className="mt-3 flex items-center gap-3 text-xs text-muted">
          <span className="shrink-0 font-medium">{sliderLabel}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={focusY}
            className="min-w-0 flex-1 accent-brand"
            onChange={(e) => onFocusYChange(Number(e.target.value))}
          />
        </label>
      ) : (
        base && (
          <p className="mt-2 mb-0 text-[11px] text-muted">Bu görselde dikey kaydırma gerekmiyor (zaten geniş kadraj).</p>
        )
      )}
    </div>
  );
}