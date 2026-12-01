/**
 * Kartu "Happy Birthday" 1440 × 1080 px: latar kuning Brighton, foto agen di bingkai putih,
 * balon & kado sederhana (digambar sendiri, tanpa aset luar). Semua teks English.
 */
import { wrapText } from './birthdayBc';

export const CARD_W = 1440;
export const CARD_H = 1080;
const YELLOW = '#FBD406';
const INK = '#111111';
const GOLD = '#D9A62E';
const DISPLAY = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
const BODY = '"Public Sans", -apple-system, BlinkMacSystemFont, sans-serif';

export interface CardInput {
  photo: CanvasImageSource & { width: number; height: number };
  name: string; // nama panggilan tanpa kode
  date: string; // mis. "1 Dec 2026"
  wish: string; // ucapan English
  office?: string;
  city?: string;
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

/** Foto memenuhi kotak (cover), fokus agak ke atas supaya wajah tidak terpotong. */
function drawCover(ctx: CanvasRenderingContext2D, img: CardInput['photo'], x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  const sx = (img.width - sw) / 2;
  const sy = Math.max(0, Math.min(img.height - sh, (img.height - sh) * 0.3));
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function balloon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  // tali
  ctx.strokeStyle = 'rgba(17,17,17,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 1.15);
  ctx.bezierCurveTo(cx - 14, cy + r * 1.6, cx + 14, cy + r * 2, cx - 4, cy + r * 2.6);
  ctx.stroke();
  // badan balon dengan kilau
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.15);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, color === '#ffffff' ? '#d9d9d9' : '#a8781c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + r * 1.15 + 8);
  ctx.lineTo(cx + 8, cy + r * 1.15 + 8);
  ctx.lineTo(cx, cy + r * 1.15 - 4);
  ctx.closePath();
  ctx.fill();
}

function gift(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#f2c14e');
  g.addColorStop(1, '#b8861f');
  ctx.fillStyle = g;
  roundRect(ctx, x, y + h * 0.22, w, h * 0.78, 10);
  ctx.fill();
  ctx.fillStyle = '#e7b23b';
  roundRect(ctx, x - 8, y + h * 0.1, w + 16, h * 0.2, 8);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w / 2 - 10, y + h * 0.1, 20, h * 0.9);
  // pita
  ctx.beginPath();
  ctx.ellipse(x + w / 2 - 26, y + h * 0.06, 26, 16, -0.4, 0, Math.PI * 2);
  ctx.ellipse(x + w / 2 + 26, y + h * 0.06, 26, 16, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s / 2, y, x - s / 2, y + s * 0.3);
  ctx.bezierCurveTo(x - s / 2, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s / 2, y + s * 0.6, x + s / 2, y + s * 0.3);
  ctx.bezierCurveTo(x + s / 2, y, x, y, x, y + s * 0.3);
  ctx.fill();
}

/** Pastikan font portal sudah termuat sebelum menggambar teks. */
export async function loadCardFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  await Promise.all(
    ['800 120px "Plus Jakarta Sans"', '700 36px "Plus Jakarta Sans"', '400 28px "Public Sans"', '600 26px "Public Sans"'].map((f) =>
      document.fonts.load(f).catch(() => undefined)
    )
  );
}

export function renderBirthdayCard(input: CardInput): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d')!;

  // Latar
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // Cincin "o" Brighton di kiri bawah
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 46;
  ctx.beginPath();
  ctx.arc(70, CARD_H + 10, 150, 0, Math.PI * 2);
  ctx.stroke();

  // Tanggal
  ctx.font = `700 30px ${DISPLAY}`;
  const dateW = ctx.measureText(input.date).width + 56;
  ctx.fillStyle = INK;
  roundRect(ctx, 64, 60, dateW, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(input.date, 92, 92);

  // Logo teks Brighton (o putih)
  ctx.font = `800 78px ${DISPLAY}`;
  ctx.textBaseline = 'alphabetic';
  const parts: [string, string][] = [
    ['Bright', INK],
    ['o', '#ffffff'],
    ['n', INK]
  ];
  const logoW = parts.reduce((s, [t]) => s + ctx.measureText(t).width, 0);
  let lx = CARD_W - 64 - logoW;
  for (const [t, color] of parts) {
    ctx.fillStyle = color;
    ctx.fillText(t, lx, 128);
    lx += ctx.measureText(t).width;
  }

  // Balon (di belakang bingkai foto)
  balloon(ctx, 1330, 300, 62, GOLD);
  balloon(ctx, 1226, 250, 52, '#ffffff');
  balloon(ctx, 1385, 430, 50, '#ffffff');
  balloon(ctx, 1290, 470, 44, GOLD);

  // Judul
  ctx.fillStyle = INK;
  ctx.font = `800 124px ${DISPLAY}`;
  ctx.fillText('HAPPY', 60, 290);
  ctx.fillText('BIRTHDAY', 60, 412);
  ctx.font = `700 38px ${DISPLAY}`;
  ctx.fillText('Have a Blessed Birthday!', 64, 492);

  // Ucapan
  ctx.font = `400 29px ${BODY}`;
  ctx.fillStyle = '#222222';
  const lines = wrapText(input.wish, 640, (s) => ctx.measureText(s).width, 6);
  let y = 548;
  for (const line of lines) {
    ctx.fillText(line, 64, y);
    y += 42;
  }

  // Nama & kantor
  y = Math.max(y + 46, 800);
  ctx.fillStyle = INK;
  ctx.font = `800 44px ${DISPLAY}`;
  ctx.fillText(input.name, 64, y);
  ctx.font = `600 27px ${BODY}`;
  ctx.fillText(input.office ?? 'Brighton HUB Cibubur', 64, y + 42);
  ctx.font = `400 25px ${BODY}`;
  ctx.fillStyle = '#333333';
  ctx.fillText(input.city ?? 'Cibubur, Bogor', 64, y + 78);

  // Bingkai foto bergaya unggahan media sosial
  const fx = 810;
  const fy = 300;
  const fw = 470;
  const fh = 590;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, fx, fy, fw, fh, 26);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, fx + 20, fy + 20, fw - 40, fh - 120, 16);
  ctx.clip();
  ctx.fillStyle = YELLOW;
  ctx.fillRect(fx + 20, fy + 20, fw - 40, fh - 120);
  drawCover(ctx, input.photo, fx + 20, fy + 20, fw - 40, fh - 120);
  ctx.restore();
  // ikon suka / komentar / kirim
  const iy = fy + fh - 74;
  ctx.fillStyle = '#e0245e';
  heart(ctx, fx + 48, iy, 30);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(fx + 104, iy + 15, 14, 0.3, Math.PI * 2 - 0.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx + 140, iy + 4);
  ctx.lineTo(fx + 172, iy + 14);
  ctx.lineTo(fx + 146, iy + 30);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#d0d0d0';
  roundRect(ctx, fx + 36, iy + 46, 160, 10, 5);
  ctx.fill();

  // Kado di pojok bingkai
  gift(ctx, fx + fw - 90, fy + fh - 130, 150, 140);

  // Titik-titik dekorasi
  ctx.fillStyle = INK;
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      ctx.arc(1010 + k * 22 + (r % 2) * 11, 965 + r * 20, 4, 0, Math.PI * 2);
      ctx.fill();
    }

  return c;
}
