/** Tanda tangan PDF: baca PDF (pdf.js dari CDN), tempel tanda tangan PNG (pdf-lib). Semua di perangkat. */

const PDFJS_VERSION = '6.2.108';
const PDFJS_URL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs`;
const PDFJS_WORKER = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;

/** Posisi tanda tangan di halaman yang tampil (0–1, titik asal kiri atas). */
export interface SigRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlacedSig extends SigRect {
  id: string;
  page: number; // 0-based
  sigId: string;
}

export interface Signature {
  id: string;
  png: Blob;
  url: string;
  /** lebar / tinggi */
  ratio: number;
}

export interface PdfBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Jaga tanda tangan tetap di dalam halaman. */
export function clampRect(r: SigRect): SigRect {
  const w = clamp(r.w, 0.03, 1);
  const h = clamp(r.h, 0.01, 1);
  return { w, h, x: clamp(r.x, 0, 1 - w), y: clamp(r.y, 0, 1 - h) };
}

/**
 * Ubah posisi di halaman tampil (sudah diputar sesuai /Rotate) menjadi parameter drawImage pdf-lib.
 * rotate = derajat berlawanan jarum jam, supaya tanda tangan tetap tegak saat halaman dibuka.
 */
export function toPdfPlacement(r: SigRect, box: PdfBox, rotation: number): { x: number; y: number; width: number; height: number; rotate: number } {
  const rot = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
  const { x: cx, y: cy, width: cw, height: ch } = box;
  const map = (u: number, v: number): [number, number] => {
    if (rot === 90) return [cx + v * cw, cy + u * ch];
    if (rot === 180) return [cx + (1 - u) * cw, cy + v * ch];
    if (rot === 270) return [cx + (1 - v) * cw, cy + (1 - u) * ch];
    return [cx + u * cw, cy + (1 - v) * ch];
  };
  const [x, y] = map(r.x, r.y + r.h); // sudut kiri bawah tanda tangan
  const sideways = rot === 90 || rot === 270;
  return { x, y, width: r.w * (sideways ? ch : cw), height: r.h * (sideways ? cw : ch), rotate: rot };
}

/** Nama file hasil: "kontrak.pdf" → "kontrak-ttd.pdf". */
export function signedName(name: string): string {
  const base = name.replace(/\.pdf$/i, '').trim() || 'dokumen';
  return `${base}-ttd.pdf`;
}

// ---------- pdf.js ----------

interface PdfJsPage {
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: { canvasContext: CanvasRenderingContext2D; canvas: HTMLCanvasElement; viewport: unknown }): { promise: Promise<void> };
}
export interface PdfJsDoc {
  numPages: number;
  getPage(n: number): Promise<PdfJsPage>;
  /** Tutup dokumen & worker (ditambahkan dari loading task). */
  close: () => Promise<void>;
}
interface PdfJsLib {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(o: { data: Uint8Array }): { promise: Promise<Omit<PdfJsDoc, 'close'>>; destroy(): Promise<void> };
}

let libPromise: Promise<PdfJsLib> | null = null;
function loadPdfJs(): Promise<PdfJsLib> {
  libPromise ??= (import(/* @vite-ignore */ PDFJS_URL) as Promise<PdfJsLib>).then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    return lib;
  });
  libPromise.catch(() => (libPromise = null));
  return libPromise;
}

export async function openPdf(bytes: Uint8Array): Promise<PdfJsDoc> {
  const lib = await loadPdfJs().catch(() => {
    throw new Error('Pembaca PDF gagal dimuat. Periksa koneksi internet lalu coba lagi.');
  });
  try {
    // pdf.js memindahkan buffer ke worker: kirim salinan agar bytes asli tetap utuh untuk disimpan.
    const task = lib.getDocument({ data: bytes.slice() });
    const doc = await task.promise;
    return Object.assign(doc, { close: () => task.destroy() });
  } catch (e) {
    const name = (e as { name?: string }).name;
    if (name === 'PasswordException') throw new Error('PDF ini dikunci kata sandi. Buka kuncinya dulu lalu unggah ulang.');
    throw new Error('File ini tidak bisa dibaca sebagai PDF.');
  }
}

/** Gambar satu halaman ke canvas selebar targetCss piksel layar. */
export async function renderPage(doc: PdfJsDoc, index: number, targetCss: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(index + 1);
  const base = page.getViewport({ scale: 1 });
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const viewport = page.getViewport({ scale: (targetCss * dpr) / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  return canvas;
}

// ---------- tanda tangan ----------

/** Potong area kosong (transparan) di sekeliling tanda tangan. */
export function trimCanvas(src: HTMLCanvasElement, pad = 6): HTMLCanvasElement | null {
  const ctx = src.getContext('2d')!;
  const { width, height } = src;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d')!.drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Foto tanda tangan di kertas: latar terang dibuat transparan, tinta dipertegas. */
export function photoToSignature(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  // Ambang dari kecerahan rata-rata kertas.
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const paper = sum / (d.length / 4);
  const hi = paper - 25; // di atas ini: kertas
  const lo = paper - 110; // di bawah ini: tinta penuh
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const a = lum >= hi ? 0 : lum <= lo ? 255 : Math.round(((hi - lum) / (hi - lo)) * 255);
    d[i + 3] = Math.min(d[i + 3], a);
    // Tinta dipergelap supaya jelas setelah dicetak.
    d[i] = Math.round(d[i] * 0.55);
    d[i + 1] = Math.round(d[i + 1] * 0.55);
    d[i + 2] = Math.round(d[i + 2] * 0.55);
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export const canvasToPng = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat gambar tanda tangan.'))), 'image/png'));

/** Tempel semua tanda tangan ke PDF asli lalu kembalikan PDF baru. */
export async function buildSignedPdf(original: Uint8Array, placed: PlacedSig[], sigs: Signature[]): Promise<Blob> {
  const { PDFDocument, degrees } = await import('pdf-lib');
  let doc;
  try {
    doc = await PDFDocument.load(original);
  } catch {
    throw new Error('PDF ini terkunci untuk diubah, jadi tanda tangan tidak bisa ditambahkan.');
  }
  const embedded = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>();
  for (const p of placed) {
    const sig = sigs.find((s) => s.id === p.sigId);
    if (!sig) continue;
    let img = embedded.get(sig.id);
    if (!img) {
      img = await doc.embedPng(new Uint8Array(await sig.png.arrayBuffer()));
      embedded.set(sig.id, img);
    }
    const page = doc.getPage(p.page);
    const box = page.getCropBox();
    const at = toPdfPlacement(p, box, page.getRotation().angle);
    page.drawImage(img, { x: at.x, y: at.y, width: at.width, height: at.height, rotate: degrees(at.rotate) });
  }
  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
