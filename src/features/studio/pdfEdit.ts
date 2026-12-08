/**
 * Edit PDF di perangkat (khusus admin): ubah teks (tutup teks lama dengan warna latar lalu tulis teks baru),
 * tambah teks, hapus/putar/urutkan/gabung halaman. Teks dibaca pdf.js, PDF baru ditulis pdf-lib.
 */
import { openPdf, toPdfPlacement, type PdfJsDoc } from './signPdf';

export type Rgb = [number, number, number];

/** Kotak di halaman tampil, pecahan 0–1 dari lebar/tinggi halaman (asal kiri atas). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Baris teks asli hasil baca pdf.js. */
export interface TextLine extends Box {
  text: string;
  /** Ukuran huruf = pecahan tinggi halaman tampil. */
  size: number;
}

export interface TextEdit extends Box {
  id: string;
  text: string;
  size: number;
  color: Rgb;
  bold: boolean;
  /** Tutup teks lama (ubah teks); null untuk teks tambahan. */
  cover: (Box & { color: Rgb }) | null;
}

export interface SourcePdf {
  id: string;
  name: string;
  bytes: Uint8Array;
}

/** Satu halaman keluaran: dari PDF sumber mana, halaman ke berapa, tambahan putaran. */
export interface OutPage {
  key: string;
  src: string;
  index: number;
  /** Putaran tambahan (derajat searah jarum jam, kelipatan 90). */
  rotate: number;
  /** Gambar halaman tampil (tanpa putaran tambahan). */
  url: string;
  /** lebar / tinggi halaman tampil (tanpa putaran tambahan). */
  aspect: number;
  lines: TextLine[];
  edits: TextEdit[];
  /** Kanvas tampil, untuk mengambil warna latar & teks. */
  canvas: HTMLCanvasElement;
}

// ---------- baca teks ----------

interface PdfJsTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}
interface PdfJsPageFull {
  getViewport(o: { scale: number }): { width: number; height: number; transform: number[] };
  getTextContent(): Promise<{ items: (PdfJsTextItem | { type: string })[] }>;
}

const mul = (m1: number[], m2: number[]) => [
  m1[0] * m2[0] + m1[2] * m2[1],
  m1[1] * m2[0] + m1[3] * m2[1],
  m1[0] * m2[2] + m1[2] * m2[3],
  m1[1] * m2[2] + m1[3] * m2[3],
  m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
  m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
];

interface RawItem {
  text: string;
  x: number;
  top: number;
  w: number;
  h: number;
}

/** Gabungkan potongan teks pada baris yang sama dan berdekatan menjadi satu baris. */
export function mergeLines(items: RawItem[]): RawItem[] {
  const sorted = [...items].sort((a, b) => a.top - b.top || a.x - b.x);
  const out: RawItem[] = [];
  for (const it of sorted) {
    const last = out[out.length - 1];
    const sameRow = last && Math.abs(last.top - it.top) < Math.min(last.h, it.h) * 0.35 && Math.abs(last.h - it.h) < Math.max(last.h, it.h) * 0.3;
    const gap = last ? it.x - (last.x + last.w) : Infinity;
    if (sameRow && gap > -last.h * 0.3 && gap < Math.max(last.h, it.h) * 0.9) {
      const space = gap > last.h * 0.12 && !last.text.endsWith(' ') && !it.text.startsWith(' ') ? ' ' : '';
      last.text += space + it.text;
      last.w = Math.max(last.x + last.w, it.x + it.w) - last.x;
      last.top = Math.min(last.top, it.top);
      last.h = Math.max(last.h, it.h);
    } else out.push({ ...it });
  }
  return out.filter((l) => l.text.trim());
}

/** Baris teks horizontal di halaman tampil (pecahan 0–1). */
export async function readLines(doc: PdfJsDoc, index: number): Promise<TextLine[]> {
  const page = (await doc.getPage(index + 1)) as unknown as PdfJsPageFull;
  const vp = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const raw: RawItem[] = [];
  for (const it of content.items) {
    if (!('str' in it) || !it.str.trim()) continue;
    const m = mul(vp.transform, it.transform);
    // Hanya teks mendatar di tampilan (teks miring/tegak dilewati).
    if (Math.abs(m[1]) > 0.01 * Math.abs(m[0]) || Math.abs(m[2]) > 0.01 * Math.abs(m[3])) continue;
    const h = Math.abs(m[3]);
    if (h < 1) continue;
    const w = it.width * (Math.abs(m[0]) / Math.hypot(it.transform[0], it.transform[1]));
    raw.push({ text: it.str, x: m[4], top: m[5] - h * 0.86, w: Math.max(w, h * 0.3), h });
  }
  return mergeLines(raw).map((l) => ({
    text: l.text.replace(/\s+/g, ' ').trim(),
    x: l.x / vp.width,
    y: l.top / vp.height,
    w: l.w / vp.width,
    h: (l.h * 1.12) / vp.height,
    size: l.h / vp.height
  }));
}

// ---------- warna ----------

/** Warna latar di sekeliling kotak (median tepi luar) dan warna teks (piksel tergelap di dalam). */
export function sampleColors(canvas: HTMLCanvasElement, b: Box): { bg: Rgb; fg: Rgb } {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const W = canvas.width;
  const H = canvas.height;
  const x0 = Math.max(0, Math.floor(b.x * W) - 3);
  const y0 = Math.max(0, Math.floor(b.y * H) - 3);
  const x1 = Math.min(W - 1, Math.ceil((b.x + b.w) * W) + 3);
  const y1 = Math.min(H - 1, Math.ceil((b.y + b.h) * H) + 3);
  const data = ctx.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data;
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const edge: Rgb[] = [];
  let dark: Rgb = [0, 0, 0];
  let darkLum = Infinity;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const i = (y * cw + x) * 4;
      const px: Rgb = [data[i], data[i + 1], data[i + 2]];
      if (y < 2 || y >= ch - 2 || x < 2 || x >= cw - 2) edge.push(px);
      else {
        const lum = 0.299 * px[0] + 0.587 * px[1] + 0.114 * px[2];
        if (lum < darkLum) {
          darkLum = lum;
          dark = px;
        }
      }
    }
  }
  const med = (k: 0 | 1 | 2) => edge.map((p) => p[k]).sort((a, b) => a - b)[Math.floor(edge.length / 2)] ?? 255;
  const bg: Rgb = [med(0), med(1), med(2)];
  return { bg, fg: darkLum === Infinity ? [0, 0, 0] : dark };
}

export const rgbCss = ([r, g, b]: Rgb) => `rgb(${r},${g},${b})`;

// ---------- buka & simpan ----------

export async function loadSource(src: SourcePdf, width: number, onProgress: (msg: string) => void): Promise<OutPage[]> {
  const doc = await openPdf(src.bytes);
  try {
    const { renderPage } = await import('./signPdf');
    const out: OutPage[] = [];
    for (let i = 0; i < doc.numPages; i++) {
      onProgress(`Membaca ${src.name}: halaman ${i + 1}/${doc.numPages}…`);
      const canvas = await renderPage(doc, i, width);
      const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Gagal menampilkan halaman.'))), 'image/jpeg', 0.9));
      const lines = await readLines(doc, i).catch(() => []);
      out.push({
        key: `${src.id}:${i}`,
        src: src.id,
        index: i,
        rotate: 0,
        url: URL.createObjectURL(blob),
        aspect: canvas.width / canvas.height,
        lines,
        edits: [],
        canvas
      });
    }
    return out;
  } finally {
    await doc.close();
  }
}

/** Karakter di luar WinAnsi (huruf standar PDF) diganti agar tidak gagal disimpan. */
export function winAnsiSafe(text: string): string {
  return text
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

export async function buildEditedPdf(sources: SourcePdf[], pages: OutPage[]): Promise<Blob> {
  const { PDFDocument, StandardFonts, degrees, rgb } = await import('pdf-lib');
  const out = await PDFDocument.create();
  const loaded = new Map<string, Awaited<ReturnType<typeof PDFDocument.load>>>();
  for (const s of sources) {
    try {
      loaded.set(s.id, await PDFDocument.load(s.bytes));
    } catch {
      throw new Error(`${s.name} terkunci untuk diubah, jadi tidak bisa disimpan.`);
    }
  }
  const regular = await out.embedFont(StandardFonts.Helvetica);
  const bold = await out.embedFont(StandardFonts.HelveticaBold);
  const color = ([r, g, b]: Rgb) => rgb(r / 255, g / 255, b / 255);
  for (const p of pages) {
    const src = loaded.get(p.src)!;
    const [page] = await out.copyPages(src, [p.index]);
    out.addPage(page);
    const baseRot = page.getRotation().angle;
    const box = page.getCropBox();
    for (const e of p.edits) {
      if (e.cover) {
        const c = toPdfPlacement(e.cover, box, baseRot);
        page.drawRectangle({ x: c.x, y: c.y, width: c.width, height: c.height, rotate: degrees(c.rotate), color: color(e.cover.color) });
      }
      const text = winAnsiSafe(e.text);
      if (!text.trim()) continue;
      const sideways = ((Math.round(baseRot / 90) * 90) % 180 + 180) % 180 === 90;
      const fontPt = e.size * (sideways ? box.width : box.height);
      const at = toPdfPlacement({ x: e.x, y: e.y, w: e.w, h: e.size * 0.86 }, box, baseRot);
      page.drawText(text, { x: at.x, y: at.y, size: fontPt, font: e.bold ? bold : regular, color: color(e.color), rotate: degrees(at.rotate) });
    }
    if (p.rotate) page.setRotation(degrees((baseRot + p.rotate) % 360));
  }
  const bytes = await out.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

export function editedPdfName(name: string): string {
  return `${name.replace(/\.pdf$/i, '').trim() || 'dokumen'}-edit.pdf`;
}
