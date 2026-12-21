import awardUrl from '../../assets/stiker/award.webp';
import logoUrl from '../../assets/stiker/logo.webp';
import { loadSuratFonts } from '../surat/suratRender';
import type { StikerData } from './stikerDesign';

/** Ukuran gambar stiker (perbandingan 55 : 25, sama dengan file alat branding Brighton). */
export const STIKER_W = 2576;
export const STIKER_H = 1170;
const YELLOW = '#FAD405';
const INK = '#111111';
const FONT = '"Montserrat", "Plus Jakarta Sans", Arial, sans-serif';
const BAND_Y = 980; // pita putih bawah
const LEFT_X = 80;
const LEFT_W = 1670; // lebar kolom kiri (nama, nomor, alamat web)
const RIGHT_CX = 2119; // tengah kolom kanan (logo, unit, award)

const cache = new Map<string, Promise<HTMLImageElement>>();
function loadImage(url: string): Promise<HTMLImageElement> {
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gambar desain gagal dimuat.'));
      img.src = url;
    });
    cache.set(url, p);
  }
  return p;
}

/** Tulis teks di tengah kolom; ukuran huruf dikecilkan bila lebih lebar dari maxW (nama panjang). */
function centered(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, cx: number, baseline: number, maxW: number) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > 40 && ctx.measureText(text).width > maxW) {
    s -= 4;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  ctx.fillText(text, cx, baseline);
}

/** Gambar stiker nama dari data agen (desain mengikuti file alat branding Brighton). */
export async function renderStiker(d: StikerData): Promise<HTMLCanvasElement> {
  await loadSuratFonts();
  const [logo, award] = await Promise.all([loadImage(logoUrl), loadImage(awardUrl)]);
  const c = document.createElement('canvas');
  c.width = STIKER_W;
  c.height = STIKER_H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, STIKER_W, BAND_Y);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, BAND_Y, STIKER_W, STIKER_H - BAND_Y);

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const cx = LEFT_X + LEFT_W / 2;
  centered(ctx, d.name.trim(), 800, 190, cx, 405, LEFT_W);
  centered(ctx, d.phone.trim(), 800, 190, cx, 630, LEFT_W);
  centered(ctx, d.link.trim(), 500, 96, cx, 760, LEFT_W);

  ctx.drawImage(logo, RIGHT_CX - logo.width / 2, 58);
  if (d.unit.trim()) centered(ctx, d.unit.trim(), 600, 78, RIGHT_CX, 298, 600);
  ctx.drawImage(award, RIGHT_CX - award.width / 2, 633 - award.height / 2);

  centered(ctx, 'JUAL | BELI | SEWA | KPR | JOIN PROPERTI', 800, 116, STIKER_W / 2, 1117, STIKER_W - 200);
  return c;
}
