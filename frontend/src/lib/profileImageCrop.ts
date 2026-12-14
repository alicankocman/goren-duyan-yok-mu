/** Kapak / avatar: object-cover + dikey konum (0 üst, 100 alt) ile kırpıp JPEG üretir */

export function computeCoverFrame(
  naturalWidth: number,
  naturalHeight: number,
  frameWidth: number,
  frameHeight: number,
  focusY: number,
) {
  const scale = Math.max(frameWidth / naturalWidth, frameHeight / naturalHeight);
  const sw = naturalWidth * scale;
  const sh = naturalHeight * scale;
  const panRange = Math.max(0, sh - frameHeight);
  const ox = (frameWidth - sw) / 2;
  const oy = (frameHeight - sh) * (focusY / 100);
  return { sw, sh, ox, oy, panRange };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Görsel okunamadı'));
    };
    img.src = url;
  });
}

function drawCoverCrop(img: HTMLImageElement, focusY: number, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas desteklenmiyor');
  const { sw, sh, ox, oy } = computeCoverFrame(img.naturalWidth, img.naturalHeight, w, h, focusY);
  ctx.drawImage(img, ox, oy, sw, sh);
  return canvas;
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality = 0.88): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Dışa aktarılamadı'))), 'image/jpeg', quality);
  });
}

async function cropToJpeg(file: File, focusY: number, w: number, h: number): Promise<Blob> {
  const img = await loadImage(file);
  return canvasToJpegBlob(drawCoverCrop(img, focusY, w, h));
}

export function cropCoverToJpeg(file: File, focusY: number) {
  return cropToJpeg(file, focusY, 1200, 300);
}

export function cropAvatarToJpeg(file: File, focusY: number) {
  return cropToJpeg(file, focusY, 400, 400);
}