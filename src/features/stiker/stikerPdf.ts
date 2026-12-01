import { PDFDocument, degrees } from 'pdf-lib';
import { PAGE_MM, STICKER_MM, stickerSlots } from './stikerLayout';

const MM = 72 / 25.4;

/** Ubah file gambar ke JPG/PNG yang bisa ditanam pdf-lib (format lain dikonversi lewat kanvas). */
async function imageBytes(file: File): Promise<{ bytes: Uint8Array; kind: 'jpg' | 'png' }> {
  const type = file.type.toLowerCase();
  if (type === 'image/jpeg' || type === 'image/jpg') return { bytes: new Uint8Array(await file.arrayBuffer()), kind: 'jpg' };
  if (type === 'image/png') return { bytes: new Uint8Array(await file.arrayBuffer()), kind: 'png' };
  const bitmap = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = bitmap.width;
  c.height = bitmap.height;
  c.getContext('2d')!.drawImage(bitmap, 0, 0);
  const blob: Blob = await new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Gambar tidak bisa dikonversi.'))), 'image/png')
  );
  return { bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'png' };
}

/** PDF satu lembar F4 berisi 41 stiker dari satu gambar (latar putih, siap cetak). */
export async function buildStikerPdf(file: File): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Stiker nama');
  const page = pdf.addPage([PAGE_MM.width * MM, PAGE_MM.height * MM]);
  const { bytes, kind } = await imageBytes(file);
  const img = kind === 'jpg' ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
  const w = STICKER_MM.width * MM;
  const h = STICKER_MM.height * MM;
  for (const s of stickerSlots()) {
    if (!s.rotated) {
      page.drawImage(img, { x: s.x * MM, y: (PAGE_MM.height - s.y - s.height) * MM, width: w, height: h });
    } else {
      // Diputar 90° searah jarum jam di sekitar titik kiri-atas kotak: atas stiker menghadap kanan.
      page.drawImage(img, { x: s.x * MM, y: (PAGE_MM.height - s.y) * MM, width: w, height: h, rotate: degrees(-90) });
    }
  }
  return pdf.save();
}
