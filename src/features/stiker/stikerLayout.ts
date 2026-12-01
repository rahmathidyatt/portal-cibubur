/**
 * Tata letak cetak Stiker Nama (dari contoh "Nama Panjang 2 Nomor.pdf"):
 * kertas F4 216 × 330 mm, stiker 55 × 25 mm, jarak 1 mm.
 * 3 kolom × 12 baris mendatar dari pojok kiri atas + 1 kolom 5 stiker diputar 90° searah jarum jam
 * di kanan (bagian bawah stiker menghadap kiri). Total 41 stiker.
 */
export const PAGE_MM = { width: 216, height: 330 };
export const STICKER_MM = { width: 55, height: 25 };
export const GAP_MM = 1;
export const STICKER_RATIO = STICKER_MM.width / STICKER_MM.height;

export interface StickerSlot {
  /** Kotak di kertas (mm, diukur dari kiri-atas). */
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
}

export function stickerSlots(): StickerSlot[] {
  const slots: StickerSlot[] = [];
  const pitchX = STICKER_MM.width + GAP_MM; // 56
  const pitchY = STICKER_MM.height + GAP_MM; // 26
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 3; c++) {
      slots.push({ x: c * pitchX, y: r * pitchY, width: STICKER_MM.width, height: STICKER_MM.height, rotated: false });
    }
  }
  const rotX = 3 * pitchX; // 168
  for (let i = 0; i < 5; i++) {
    slots.push({ x: rotX, y: i * pitchX, width: STICKER_MM.height, height: STICKER_MM.width, rotated: true });
  }
  return slots;
}

/** Rasio gambar berbeda >3% dari 55:25 → perlu peringatan (gambar akan ditarik pas kotak). */
export function ratioMismatch(width: number, height: number): boolean {
  if (!width || !height) return true;
  return Math.abs(width / height / STICKER_RATIO - 1) > 0.03;
}

/** Nama file PDF dari nama gambar. */
export function stikerPdfName(original: string): string {
  const base = original.replace(/\.[^.]+$/, '').trim() || 'stiker';
  return `Stiker-${base}.pdf`;
}
