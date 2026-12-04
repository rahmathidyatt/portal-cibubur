import d1 from '../../assets/flyer/design-01.webp';
import d2 from '../../assets/flyer/design-02.webp';
import d3 from '../../assets/flyer/design-03.webp';
import d4 from '../../assets/flyer/design-04.webp';
import d5 from '../../assets/flyer/design-05.webp';
import d6 from '../../assets/flyer/design-06.webp';
import d7 from '../../assets/flyer/design-07.webp';
import d8 from '../../assets/flyer/design-08.webp';
import d9 from '../../assets/flyer/design-09.webp';
import d10 from '../../assets/flyer/design-10.webp';
import d11 from '../../assets/flyer/design-11.webp';
import d12 from '../../assets/flyer/design-12.webp';
import { loadSuratFonts } from '../surat/suratRender';
import { FLYER_H, FLYER_W, FLYERS, textFor, type FlyerData, type FlyerLayout, type TextSlot } from './flyerLayouts';

const FONT = '"Montserrat", "Plus Jakarta Sans", Arial, sans-serif';

const TEMPLATES = [d1, d2, d3, d4, d5, d6, d7, d8, d9, d10, d11, d12];
export const templateUrl = (id: number): string => TEMPLATES[id - 1];

const imgCache = new Map<string, Promise<HTMLImageElement>>();
function loadImage(url: string): Promise<HTMLImageElement> {
  let p = imgCache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Desain flyer gagal dimuat.'));
      img.src = url;
    });
    imgCache.set(url, p);
  }
  return p;
}

let measureCtx: CanvasRenderingContext2D | null = null;
function ink(text: string, weight: number, size: number) {
  measureCtx ??= document.createElement('canvas').getContext('2d')!;
  measureCtx.font = `${weight} ${size}px ${FONT}`;
  const m = measureCtx.measureText(text);
  return { left: m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight, ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent };
}

interface Fit {
  weight: number;
  size: number;
  baseline: number;
}
const fitCache = new Map<string, Fit>();

/** Ukuran huruf yang membuat teks contoh tepat selebar kotak tintanya (tebal huruf sesuai contoh). */
function calibrate(slot: TextSlot): Fit {
  const weight = slot.weight ?? 700;
  const key = `${weight}|${slot.sample}|${slot.box.join(',')}`;
  const hit = fitCache.get(key);
  if (hit) return hit;
  const [x0, , x1, y1] = slot.box;
  const m = ink(slot.sample, weight, 100);
  const size = ((x1 - x0) / (m.left + m.right)) * 100;
  const fit = { weight, size, baseline: y1 - (m.descent * size) / 100 };
  fitCache.set(key, fit);
  return fit;
}

/** Tulis teks pada slot: posisi & ukuran seperti contoh, mengecil bila lebih lebar dari maxW. */
function drawSlot(ctx: CanvasRenderingContext2D, slot: TextSlot, text: string, override?: { baseline?: number; right?: number; size?: number }) {
  if (!text) return;
  const fit = calibrate(slot);
  let size = override?.size ?? fit.size;
  let m = ink(text, fit.weight, size);
  if (m.left + m.right > slot.maxW) {
    size *= slot.maxW / (m.left + m.right);
    m = ink(text, fit.weight, size);
  }
  // Teks yang mengecil tetap di tengah tinggi huruf contoh.
  const capShift = ((fit.size - size) * 0.7) / 2;
  const y = (override?.baseline ?? fit.baseline) - capShift;
  const [x0, , x1] = slot.box;
  const right = override?.right ?? x1;
  const x = slot.align === 'left' ? x0 + m.left : slot.align === 'right' ? right - m.right : (x0 + x1) / 2 - (m.right - m.left) / 2;
  ctx.font = `${fit.weight} ${size}px ${FONT}`;
  ctx.fillStyle = slot.color ?? '#000';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function wrap(text: string, weight: number, size: number, maxW: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    const m = ink(next, weight, size);
    if (cur && m.left + m.right > maxW) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawAddress(ctx: CanvasRenderingContext2D, layout: FlyerLayout, d: FlyerData) {
  const a = layout.address!;
  const l1 = calibrate(a.lines[0]);
  const l2 = calibrate(a.lines[1]);
  const gap = l2.baseline - l1.baseline;
  const right = a.lines[0].box[2];
  const maxW = a.lines[0].maxW;
  let size = l1.size;
  let lines = wrap(d.alamat, l1.weight, size, maxW);
  while (lines.length > a.maxLines && size > l1.size * 0.6) {
    size *= 0.94;
    lines = wrap(d.alamat, l1.weight, size, maxW);
  }
  const lineGap = gap * Math.max(0.8, size / l1.size);
  const lastBase = l2.baseline;
  const firstBase = lastBase - (lines.length - 1) * lineGap;
  lines.forEach((line, i) => drawSlot(ctx, a.lines[0], line, { baseline: lastBase - (lines.length - 1 - i) * lineGap, right, size }));
  const unitFit = calibrate(a.unit);
  const unitGap = l1.baseline - unitFit.baseline;
  drawSlot(ctx, a.unit, textFor('unitFull', d), { baseline: lines.length ? firstBase - unitGap : unitFit.baseline });
  if (a.phone) drawSlot(ctx, a.phone, textFor('officePhone', d));
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const sizeOf = (img: CanvasImageSource) =>
  img instanceof HTMLImageElement ? { w: img.naturalWidth, h: img.naturalHeight } : { w: (img as HTMLCanvasElement).width, h: (img as HTMLCanvasElement).height };

export interface FlyerImages {
  photo: CanvasImageSource | null;
  qr: CanvasImageSource | null;
}

export async function prepareFlyers(): Promise<void> {
  await loadSuratFonts();
  await Promise.all(FLYERS.map((f) => loadImage(templateUrl(f.id))));
}

/** Gambar satu flyer penuh (1414 × 2000). */
export async function renderFlyer(layout: FlyerLayout, d: FlyerData, imgs: FlyerImages): Promise<HTMLCanvasElement> {
  await loadSuratFonts();
  const tpl = await loadImage(templateUrl(layout.id));
  const c = document.createElement('canvas');
  c.width = FLYER_W;
  c.height = FLYER_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tpl, 0, 0, FLYER_W, FLYER_H);

  if (layout.photo && imgs.photo) {
    const { cx, cy, r } = layout.photo;
    const { w, h } = sizeOf(imgs.photo);
    const side = Math.min(w, h);
    const sx = (w - side) / 2;
    const sy = h > w ? Math.min((h - side) * 0.15, h - side) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.drawImage(imgs.photo, sx, sy, side, side, cx - r, cy - r, 2 * r, 2 * r);
    ctx.restore();
  }

  if (layout.qr && imgs.qr) {
    const { x0, y0, x1, y1, radius } = layout.qr;
    ctx.save();
    roundRect(ctx, x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, radius);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.clip();
    const pad = 8;
    const bw = x1 - x0 - pad * 2;
    const bh = y1 - y0 - pad * 2;
    const { w, h } = sizeOf(imgs.qr);
    const k = Math.min(bw / w, bh / h);
    ctx.drawImage(imgs.qr, x0 + pad + (bw - w * k) / 2, y0 + pad + (bh - h * k) / 2, w * k, h * k);
    ctx.restore();
  }

  for (const slot of layout.texts) drawSlot(ctx, slot, textFor(slot.key, d));
  if (layout.address) drawAddress(ctx, layout, d);
  if (layout.addressLine) drawSlot(ctx, layout.addressLine, d.alamat.trim());
  return c;
}

export const canvasToPng = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat PNG.'))), 'image/png'));

/** PDF ukuran A4 berisi flyer. */
export async function flyerPdf(c: HTMLCanvasElement): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(new Uint8Array(await (await canvasToPng(c)).arrayBuffer()));
  const page = doc.addPage([595.28, 841.89]);
  page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  return new Blob([(await doc.save()) as BlobPart], { type: 'application/pdf' });
}
