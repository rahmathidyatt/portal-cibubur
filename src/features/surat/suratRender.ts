import badgeUrl from '../../assets/surat/badge.webp';
import logoUrl from '../../assets/surat/logo.webp';
import { bodyBlocks, contactName, shownPhone, toWords, wrapWords, type Run, type SuratData } from './suratLayout';

/** Ukuran contoh surat (satuan tata letak), dicetak ke A4 300 dpi. */
const BASE_W = 1414;
const BASE_H = 2000;
export const OUT_W = 2480;
export const OUT_H = 3508;
const S = OUT_W / BASE_W;

const FONT = '"Montserrat", "Plus Jakarta Sans", "Public Sans", Arial, sans-serif';
const INK = '#111111';
const LEFT = 98;
const RIGHT = 1316;
const BODY = 21.6;
const LH = 28.6;

let fontsReady: Promise<void> | null = null;
/** Muat Montserrat (Google Fonts) sekali. */
export function loadSuratFonts(): Promise<void> {
  fontsReady ??= (async () => {
    if (!document.querySelector('link[data-surat-font]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;700;800&display=swap';
      link.dataset.suratFont = '1';
      document.head.appendChild(link);
      await new Promise<void>((resolve) => {
        link.onload = () => resolve();
        link.onerror = () => resolve();
        window.setTimeout(resolve, 4000);
      });
    }
    await Promise.all(
      ['400 20px Montserrat', '500 20px Montserrat', '700 20px Montserrat', '800 20px Montserrat'].map((f) => document.fonts.load(f).catch(() => undefined))
    );
  })();
  return fontsReady;
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();
function loadImage(url: string): Promise<HTMLImageElement> {
  let p = imgCache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gambar gagal dimuat.'));
      img.src = url;
    });
    imgCache.set(url, p);
  }
  return p;
}

const font = (weight: number, size: number) => `${weight} ${size * S}px ${FONT}`;

/** Tulis satu teks; bila lebih lebar dari maxW, ukuran huruf dikecilkan. */
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number): number {
  let s = size;
  ctx.font = font(weight, s);
  while (s > 10 && ctx.measureText(text).width > maxW * S) {
    s -= 0.5;
    ctx.font = font(weight, s);
  }
  return ctx.measureText(text).width / S;
}

function drawRuns(
  ctx: CanvasRenderingContext2D,
  runs: Run[],
  x: number,
  y: number,
  maxW: number,
  justify: boolean,
  size = BODY
): number {
  const measure = (r: Run) => {
    ctx.font = font(r.bold ? 700 : 400, size);
    return ctx.measureText(r.text).width / S;
  };
  ctx.font = font(400, size);
  const space = ctx.measureText(' ').width / S;
  const lines = wrapWords(toWords(runs, measure), maxW, space);
  lines.forEach((line, i) => {
    const gaps = line.words.length - 1;
    const gap = justify && !line.last && gaps > 0 ? (maxW - line.width) / gaps : space;
    let cx = x;
    const by = y + i * LH;
    for (const w of line.words) {
      for (const part of w.parts) {
        ctx.font = font(part.bold ? 700 : 400, size);
        ctx.fillText(part.text, cx * S, by * S);
        const pw = ctx.measureText(part.text).width / S;
        if (part.underline) ctx.fillRect(cx * S, (by + 2.5) * S, pw * S, 1.3 * S);
        cx += pw;
      }
      cx += gap;
    }
  });
  return y + (lines.length - 1) * LH; // garis dasar baris terakhir
}

/** Gambar surat lengkap. photo boleh null (lingkaran kuning kosong). */
export async function renderSurat(data: SuratData, photo: CanvasImageSource | null): Promise<HTMLCanvasElement> {
  await loadSuratFonts();
  const [logo, badge] = await Promise.all([loadImage(logoUrl), loadImage(badgeUrl)]);
  const c = document.createElement('canvas');
  c.width = OUT_W;
  c.height = OUT_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';

  // Logo
  const logoW = 415;
  ctx.drawImage(logo, LEFT * S, 93 * S, logoW * S, ((logoW * logo.height) / logo.width) * S);

  // Foto bulat
  const cx = 1194;
  const cy = 188;
  const r = 128;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx * S, cy * S, r * S, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#FFD200';
  ctx.fill();
  if (photo) {
    ctx.clip();
    const { width: pw, height: ph } = sizeOf(photo);
    const side = Math.min(pw, ph);
    // Potong persegi: tengah horizontal, bagian atas untuk foto potret (kepala tidak terpotong).
    const sx = (pw - side) / 2;
    const sy = ph > pw ? Math.min((ph - side) * 0.15, ph - side) : 0;
    ctx.drawImage(photo, sx, sy, side, side, (cx - r) * S, (cy - r) * S, 2 * r * S, 2 * r * S);
  }
  ctx.restore();
  ctx.fillStyle = INK;

  // Nama & jabatan (tengah kolom kanan; bergeser ke kiri bila panjang)
  const nameW = fitText(ctx, data.nama.trim(), 700, 37, 560);
  ctx.font = font(400, 32);
  const roleW = fitText(ctx, data.jabatan.trim(), 400, 32, 560);
  const colCenter = Math.min(900, 1046 - Math.max(nameW, roleW) / 2);
  ctx.textAlign = 'center';
  fitText(ctx, data.nama.trim(), 700, 37, 560);
  ctx.fillText(data.nama.trim(), colCenter * S, 175 * S);
  fitText(ctx, data.jabatan.trim(), 400, 32, 560);
  ctx.fillText(data.jabatan.trim(), colCenter * S, 212 * S);
  ctx.textAlign = 'left';

  // Penerima & judul
  ctx.font = font(400, BODY);
  ctx.fillText('Yth. Bapak/Ibu/Saudara/i', LEFT * S, 248 * S);
  ctx.fillText('Di Tempat', LEFT * S, 276 * S);
  ctx.font = font(800, 25.5);
  ctx.fillText('PERKENALAN LAYANAN BRIGHTON', LEFT * S, 341 * S);

  // Isi
  let y = 408;
  let first = true;
  for (const b of bodyBlocks(data.tradeArea)) {
    y = first ? y : y + b.gap;
    first = false;
    if (b.kind === 'heading') {
      ctx.font = font(800, BODY);
      ctx.fillText(b.text, LEFT * S, y * S);
    } else if (b.kind === 'para') {
      y = drawRuns(ctx, b.runs, LEFT, y, RIGHT - LEFT, b.justify);
    } else if (b.kind === 'dot') {
      ctx.font = font(400, BODY);
      ctx.fillText('·', LEFT * S, y * S);
      y = drawRuns(ctx, b.runs, LEFT + 12, y, 1200 - LEFT - 12, false);
    } else {
      ctx.beginPath();
      ctx.arc(115 * S, (y - 7) * S, 3 * S, 0, Math.PI * 2);
      ctx.fill();
      y = drawRuns(ctx, b.runs, 136, y, RIGHT - 136, true);
    }
  }

  // Kontak
  ctx.font = font(500, 27);
  ctx.fillText('Informasi Hubungi :', LEFT * S, 1795 * S);
  const contactLines = [contactName(data), data.bisnisUnit.trim(), shownPhone(data)];
  contactLines.forEach((t, i) => {
    fitText(ctx, t, 800, 36, 1070);
    ctx.fillText(t, LEFT * S, (1840 + i * 44) * S);
  });

  // Logo LRQA
  const bw = 130;
  ctx.drawImage(badge, 1188 * S, 1774 * S, bw * S, ((bw * badge.height) / badge.width) * S);
  return c;
}

function sizeOf(img: CanvasImageSource): { width: number; height: number } {
  if (img instanceof HTMLImageElement) return { width: img.naturalWidth, height: img.naturalHeight };
  if (img instanceof HTMLCanvasElement || img instanceof ImageBitmap) return { width: img.width, height: img.height };
  return { width: (img as { width: number }).width, height: (img as { height: number }).height };
}

export const BASE_SIZE = { w: BASE_W, h: BASE_H };

/** PDF A4 berisi gambar surat. */
export async function suratPdf(canvas: HTMLCanvasElement): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const png = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat PDF.'))), 'image/png'));
  const img = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
  const page = doc.addPage([595.28, 841.89]);
  page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
