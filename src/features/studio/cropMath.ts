/** Hitungan kotak crop (dalam piksel foto). */

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Corner = 'nw' | 'ne' | 'sw' | 'se';

/** Ukuran crop paling kecil (piksel foto). */
export const MIN_CROP = 32;

/** "4:5" atau "1080x1350" → rasio lebar/tinggi; null bila tidak valid. */
export function parseRatio(w: string | number, h: string | number): number | null {
  const a = Number(String(w).replace(',', '.'));
  const b = Number(String(h).replace(',', '.'));
  return a > 0 && b > 0 && Number.isFinite(a / b) ? a / b : null;
}

/** Kotak terbesar di tengah foto dengan rasio tertentu (null = seluruh foto). */
export function fitRect(imgW: number, imgH: number, ratio: number | null): CropRect {
  if (!ratio) return { x: 0, y: 0, w: imgW, h: imgH };
  let w = imgW;
  let h = w / ratio;
  if (h > imgH) {
    h = imgH;
    w = h * ratio;
  }
  return { x: (imgW - w) / 2, y: (imgH - h) / 2, w, h };
}

export function moveRect(r: CropRect, dx: number, dy: number, imgW: number, imgH: number): CropRect {
  return { ...r, x: Math.min(imgW - r.w, Math.max(0, r.x + dx)), y: Math.min(imgH - r.h, Math.max(0, r.y + dy)) };
}

/** Tarik satu sudut; sudut seberangnya tetap. Rasio dijaga bila ada. */
export function resizeRect(start: CropRect, corner: Corner, dx: number, dy: number, ratio: number | null, imgW: number, imgH: number): CropRect {
  const west = corner === 'nw' || corner === 'sw';
  const north = corner === 'nw' || corner === 'ne';
  const ax = west ? start.x + start.w : start.x; // sudut tetap
  const ay = north ? start.y + start.h : start.y;
  const maxW = west ? ax : imgW - ax;
  const maxH = north ? ay : imgH - ay;
  let w = start.w + (west ? -dx : dx);
  let h = start.h + (north ? -dy : dy);
  if (ratio) {
    w = Math.max(w, h * ratio);
    w = Math.min(w, maxW, maxH * ratio);
    w = Math.max(w, Math.min(MIN_CROP, maxW, maxH * ratio));
    h = w / ratio;
  } else {
    w = Math.min(Math.max(w, MIN_CROP), maxW);
    h = Math.min(Math.max(h, MIN_CROP), maxH);
  }
  return { x: west ? ax - w : ax, y: north ? ay - h : ay, w, h };
}

/** Putar foto 90° searah jarum jam. */
export function rotateCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.height;
  c.height = src.width;
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(src, 0, 0);
  return c;
}

export function cropCanvas(src: HTMLCanvasElement, r: CropRect): HTMLCanvasElement {
  const x = Math.round(r.x);
  const y = Math.round(r.y);
  const w = Math.max(1, Math.min(src.width - x, Math.round(r.w)));
  const h = Math.max(1, Math.min(src.height - y, Math.round(r.h)));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, x, y, w, h, 0, 0, w, h);
  return c;
}
