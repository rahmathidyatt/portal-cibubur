/**
 * Foto PA: aturan template & penempatan otomatis.
 * Template = kotak kuning #FBD406 3375×3375 px dengan dua garis bantu (diukur dari contoh foto PA):
 * puncak kepala di 12% dari atas, dagu di 59,5% dari atas.
 */
export const TEMPLATE_SIZE = 3375;
export const TEMPLATE_COLOR = '#FBD406';
export const GUIDE_TOP = 0.12;
export const GUIDE_CHIN = 0.595;
export const MAX_BYTES = 5 * 1024 * 1024;
/** Ukuran yang dicoba berurutan sampai PNG ≤ 5 MB. */
export const EXPORT_SIZES = [3375, 3000, 2700, 2400, 2100, 1800, 1500];

/** Posisi foto pada kanvas persegi (satuan: piksel kanvas `size`). */
export interface Placement {
  scale: number; // piksel kanvas per piksel foto
  x: number; // posisi kiri foto di kanvas
  y: number; // posisi atas foto di kanvas
}

export interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Hitung penempatan: puncak kepala → garis atas, dagu → garis bawah, wajah di tengah horizontal.
 * headTop & chin & centerX dalam piksel foto asli.
 */
export function placeByHead(headTop: number, chin: number, centerX: number, size: number): Placement {
  const span = Math.max(1, chin - headTop);
  const scale = ((GUIDE_CHIN - GUIDE_TOP) * size) / span;
  return { scale, x: size / 2 - centerX * scale, y: GUIDE_TOP * size - headTop * scale };
}

/**
 * Cadangan bila wajah tidak terdeteksi: puncak kepala ke garis atas, lebar badan ±85% kanvas.
 */
export function placeByBody(top: number, left: number, right: number, size: number): Placement {
  const width = Math.max(1, right - left);
  const scale = (0.85 * size) / width;
  const centerX = (left + right) / 2;
  return { scale, x: size / 2 - centerX * scale, y: GUIDE_TOP * size - top * scale };
}

/** Ubah penempatan dari satu ukuran kanvas ke ukuran lain (pratinjau → unduhan). */
export function rescalePlacement(p: Placement, from: number, to: number): Placement {
  const k = to / from;
  return { scale: p.scale * k, x: p.x * k, y: p.y * k };
}

/** Zoom di sekitar satu titik kanvas (cx, cy) supaya titik itu tidak bergeser. */
export function zoomAround(p: Placement, factor: number, cx: number, cy: number): Placement {
  const scale = p.scale * factor;
  return { scale, x: cx - (cx - p.x) * factor, y: cy - (cy - p.y) * factor };
}

/**
 * Batas foto (bukan latar) dari mask alpha: baris teratas & kolom kiri/kanan dengan alpha > ambang.
 * Bila `colFrom..colTo` diberikan, puncak dicari hanya di kolom itu (di atas wajah).
 */
export function maskBounds(
  alpha: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 128,
  colFrom = 0,
  colTo = width - 1
): { top: number; left: number; right: number; bottom: number } | null {
  let top = -1;
  for (let y = 0; y < height && top < 0; y++) {
    for (let x = Math.max(0, colFrom); x <= Math.min(width - 1, colTo); x++) {
      if (alpha[y * width + x] > threshold) {
        top = y;
        break;
      }
    }
  }
  if (top < 0) return null;
  let left = width;
  let right = -1;
  let bottom = top;
  for (let y = top; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] > threshold) {
        if (x < left) left = x;
        if (x > right) right = x;
        bottom = y;
      }
    }
  }
  return { top, left, right, bottom };
}

/** Nama file unduhan: nama asli tanpa ekstensi + "-PA.png". */
export function outputName(original: string): string {
  const base = original.replace(/\.[^.]+$/, '').trim() || 'foto';
  return `${base}-PA.png`;
}

/**
 * Foto yang latarnya sudah dihapus (PNG/WebP transparan): kembalikan alpha-nya sebagai mask agar
 * latar tidak dihapus ulang (penghapusan ulang mengikis garis tepi). null = foto berlatar biasa.
 * Dianggap transparan bila minimal 30% piksel tepi gambar hampir tembus pandang.
 */
export function existingAlphaMask(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array | null {
  let edge = 0;
  let clear = 0;
  const check = (x: number, y: number) => {
    edge++;
    if (rgba[(y * width + x) * 4 + 3] < 16) clear++;
  };
  for (let x = 0; x < width; x++) {
    check(x, 0);
    check(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    check(0, y);
    check(width - 1, y);
  }
  if (edge === 0 || clear / edge < 0.3) return null;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 3];
  return mask;
}
