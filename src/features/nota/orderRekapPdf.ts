import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { STATUS_LABEL, taskText, type MessengerOrder } from './orders';
import type { SavedNota } from './notaModel';

/** Satu baris rekap order untuk HRD. KM & biaya diambil dari nota tersimpan (kosong bila belum ada nota). */
export interface RekapRow {
  masuk: string; // YYYY-MM-DD (WIB)
  kerja: string | null;
  agen: string;
  unit: string;
  alamat: string;
  tugas: string;
  status: string;
  km: number | null;
  biaya: number | null;
}

export function rekapRows(orders: MessengerOrder[], notaByOrder: Map<number, SavedNota>): RekapRow[] {
  return [...orders]
    .sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))
    .map((o) => {
      const n = notaByOrder.get(o.id);
      return {
        masuk: new Date(Date.parse(o.submitted_at) + 7 * 3600_000).toISOString().slice(0, 10),
        kerja: o.work_date,
        agen: o.agent.trim(),
        unit: o.unit.trim(),
        alamat: o.address.trim(),
        tugas: taskText(o),
        status: STATUS_LABEL[o.status],
        km: n ? Number(n.distance_km) : null,
        biaya: n ? n.total : null
      };
    });
}

const COLS: { key: keyof RekapRow | 'no'; title: string; w: number; right?: boolean }[] = [
  { key: 'no', title: 'No', w: 24, right: true },
  { key: 'masuk', title: 'Tgl masuk', w: 58 },
  { key: 'kerja', title: 'Tgl kerja', w: 58 },
  { key: 'agen', title: 'Agen', w: 92 },
  { key: 'unit', title: 'Unit', w: 62 },
  { key: 'alamat', title: 'Alamat', w: 196 },
  { key: 'tugas', title: 'Tugas', w: 136 },
  { key: 'status', title: 'Status', w: 62 },
  { key: 'km', title: 'KM', w: 38, right: true },
  { key: 'biaya', title: 'Biaya nota', w: 60, right: true }
];

const PAGE_W = 842;
const PAGE_H = 595;
const M = 28;
const SIZE = 8;
const LINE = 10;
const PAD = 3;

/** Helvetica standar hanya mendukung WinAnsi: ganti karakter lain agar PDF tidak gagal dibuat. */
const safe = (s: string) =>
  s
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
    .trim();

const dd = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '-');
const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString('id-ID').replace(/,/g, '.')}`;
const km = (n: number) => (Math.round(n * 10) / 10).toLocaleString('id-ID');

function wrap(text: string, font: PDFFont, width: number): string[] {
  const words = safe(text).split(' ');
  const lines: string[] = [];
  let cur = '';
  const fits = (s: string) => font.widthOfTextAtSize(s, SIZE) <= width;
  for (let w of words) {
    // Kata yang lebih panjang dari kolom dipotong per karakter.
    while (!fits(w)) {
      let i = w.length - 1;
      while (i > 1 && !fits(w.slice(0, i))) i--;
      if (cur) {
        lines.push(cur);
        cur = '';
      }
      lines.push(w.slice(0, i));
      w = w.slice(i);
    }
    const next = cur ? `${cur} ${w}` : w;
    if (fits(next)) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur || !lines.length) lines.push(cur);
  return lines;
}

function cellText(r: RekapRow, key: (typeof COLS)[number]['key'], no: number): string {
  switch (key) {
    case 'no':
      return String(no);
    case 'masuk':
    case 'kerja':
      return dd(r[key]);
    case 'km':
      return r.km === null ? '-' : km(r.km);
    case 'biaya':
      return r.biaya === null ? '-' : rupiah(r.biaya);
    default:
      return (r[key] as string) || '-';
  }
}

/** PDF A4 mendatar berisi rekap order (judul, keterangan saringan, tabel, baris total, nomor halaman). */
export async function buildOrderRekapPdf(rows: RekapRow[], info: { subtitle: string; printedAt: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Rekap Order Smart Messenger');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.06, 0.09, 0.16);
  const grid = rgb(0.8, 0.82, 0.85);
  const head = rgb(0.98, 0.84, 0.36);
  const tableW = COLS.reduce((s, c) => s + c.w, 0);
  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const xs: number[] = [];
  COLS.reduce((x, c) => (xs.push(x), x + c.w), M);

  const drawRow = (cells: string[][], height: number, f: PDFFont, fill?: ReturnType<typeof rgb>) => {
    if (fill) page.drawRectangle({ x: M, y: y - height, width: tableW, height, color: fill });
    page.drawLine({ start: { x: M, y: y - height }, end: { x: M + tableW, y: y - height }, thickness: 0.5, color: grid });
    COLS.forEach((c, i) => {
      cells[i].forEach((line, li) => {
        const tw = f.widthOfTextAtSize(line, SIZE);
        const x = c.right ? xs[i] + c.w - PAD - tw : xs[i] + PAD;
        page.drawText(line, { x, y: y - PAD - SIZE - li * LINE + 1, size: SIZE, font: f, color: ink });
      });
      page.drawLine({ start: { x: xs[i], y }, end: { x: xs[i], y: y - height }, thickness: 0.5, color: grid });
    });
    page.drawLine({ start: { x: M + tableW, y }, end: { x: M + tableW, y: y - height }, thickness: 0.5, color: grid });
    y -= height;
  };

  const header = () => {
    const cells = COLS.map((c) => [c.title]);
    page.drawLine({ start: { x: M, y }, end: { x: M + tableW, y }, thickness: 0.5, color: grid });
    drawRow(cells, LINE + PAD * 2, bold, head);
  };

  const newPage = (first: boolean) => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = PAGE_H - M;
    if (first) {
      page.drawText('Rekap Order Smart Messenger - Brighton HUB Cibubur', { x: M, y: y - 14, size: 14, font: bold, color: ink });
      page.drawText(safe(info.subtitle), { x: M, y: y - 30, size: 9, font, color: ink });
      page.drawText(safe(`Dicetak ${info.printedAt}`), { x: M, y: y - 42, size: 8, font, color: rgb(0.4, 0.43, 0.48) });
      y -= 54;
    }
    header();
  };

  newPage(true);
  rows.forEach((r, idx) => {
    const cells = COLS.map((c) => wrap(cellText(r, c.key, idx + 1), font, c.w - PAD * 2));
    const height = Math.max(...cells.map((l) => l.length)) * LINE + PAD * 2;
    if (y - height < M + 16) newPage(false);
    drawRow(cells, height, font);
  });

  const withNota = rows.filter((r) => r.biaya !== null);
  const totalCells = COLS.map((c) => {
    if (c.key === 'agen') return [`Total ${rows.length} order`];
    if (c.key === 'alamat') return [`${withNota.length} order sudah ada nota`];
    if (c.key === 'km') return [km(withNota.reduce((s, r) => s + (r.km ?? 0), 0))];
    if (c.key === 'biaya') return [rupiah(withNota.reduce((s, r) => s + (r.biaya ?? 0), 0))];
    return [''];
  });
  if (y - (LINE + PAD * 2) < M + 16) newPage(false);
  drawRow(totalCells, LINE + PAD * 2, bold, rgb(1, 0.97, 0.86));

  pages.forEach((p, i) => {
    const t = `Halaman ${i + 1} dari ${pages.length}`;
    p.drawText(t, { x: PAGE_W - M - font.widthOfTextAtSize(t, 8), y: M - 14, size: 8, font, color: rgb(0.4, 0.43, 0.48) });
  });
  return doc.save();
}
