/** PDF "Daftar Pengecekan Stok Banner & Plank" (A4, Helvetica), tata letak sama dengan contoh. */
import { longDate, paginate, reportRows, type BannerReport } from './bannerReport';

const PAGE_W = 595.276;
const PAGE_H = 841.89;
const LEFT = 34.016;
const RIGHT = 561.26;
/** Batas kolom: No | Nama Agen | Kantor | Alat | Jenis | Stok Program | Stok Fisik. */
const COLS = [34.016, 59.53, 172.91, 274.96, 342.99, 436.54, 498.9, 561.26];
const ROW_H = 18;
const HEAD_H = 30;
const PAD = 6;
const NAVY = [0.121569, 0.219608, 0.392157] as const;
const GROUP_BG = [0.862745, 0.901961, 0.945098] as const;
const GRID = 0.501961;

/** Huruf di luar WinAnsi (Helvetica bawaan PDF) diganti agar tidak gagal. */
const safe = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '?');

export async function buildBannerPdf(report: BannerReport, title = 'Daftar Pengecekan Stok Banner & Plank'): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(title === 'Daftar Pengecekan Stok Banner & Plank' ? `Cek Stok Banner & Plank ${longDate(report.date)}` : title);
  doc.setProducer('Portal Brighton HUB Cibubur');

  type Font = typeof font;
  /** Lebar tanpa kerning (pdf-lib menggambar tanpa kerning). */
  const width = (t: string, f: Font, size: number) => [...t].reduce((n, ch) => n + f.widthOfTextAtSize(ch, size), 0);
  const black = rgb(0, 0, 0);
  const white = rgb(1, 1, 1);
  const grid = rgb(GRID, GRID, GRID);
  const Y = (top: number) => PAGE_H - top; // koordinat dari atas → PDF

  const pages = paginate(reportRows(report.items));
  pages.forEach((rows, pi) => {
    const page = doc.addPage([PAGE_W, PAGE_H]);
    const text = (s: string, x: number, baselineTop: number, f: Font, size: number, color = black) =>
      page.drawText(safe(s), { x, y: Y(baselineTop), size, font: f, color });
    const center = (s: string, x0: number, x1: number, baselineTop: number, f: Font, size: number, color = black) =>
      text(s, (x0 + x1) / 2 - width(safe(s), f, size) / 2, baselineTop, f, size, color);
    /** Rata kiri; mengecil bila lebih lebar dari kolom. */
    const fit = (s: string, x0: number, x1: number, baselineTop: number, f: Font, size: number) => {
      const t = safe(s);
      const w = width(t, f, size);
      // Seperti contoh: teks boleh sedikit melewati garis kolom. Bila akan menabrak teks kolom
      // berikutnya, huruf dikecilkan sampai muat di dalam kolom.
      const sz = w > x1 - x0 - 1 ? (size * (x1 - x0 - PAD * 2)) / w : size;
      text(t, x0 + PAD, baselineTop, f, sz);
    };
    const hline = (top: number) => page.drawLine({ start: { x: LEFT, y: Y(top) }, end: { x: RIGHT, y: Y(top) }, thickness: 0.4, color: grid });
    const vline = (x: number, t0: number, t1: number) => page.drawLine({ start: { x, y: Y(t0) }, end: { x, y: Y(t1) }, thickness: 0.4, color: grid });

    let top = 40.016;
    if (pi === 0) {
      center(title, 0, PAGE_W, 58.0, bold, title.length > 44 ? 16 : 18);
      text(
        `Tanggal cek: ${longDate(report.date)}   |   Jumlah item: ${report.items.length}   |   Total stok program: ${report.totalProgram}`,
        40.016,
        78.02,
        font,
        10
      );
      top = 86.016;
    }

    // Judul kolom
    const tableTop = top;
    page.drawRectangle({ x: LEFT, y: Y(top + HEAD_H), width: RIGHT - LEFT, height: HEAD_H, color: rgb(...NAVY) });
    const heads: [string, string?][] = [['No'], ['Nama Agen'], ['Kantor'], ['Alat'], ['Jenis'], ['Stok', 'Program'], ['Stok', 'Fisik']];
    heads.forEach(([a, b], i) => {
      if (b) {
        center(a, COLS[i], COLS[i + 1], top + 11.5, bold, 8.5, white);
        center(b, COLS[i], COLS[i + 1], top + 23.5, bold, 8.5, white);
      } else center(a, COLS[i], COLS[i + 1], top + 17.5, bold, 8.5, white);
    });
    // Garis tegak judul
    for (let i = 1; i < COLS.length - 1; i++) vline(COLS[i], top, top + HEAD_H);
    hline(top);
    top += HEAD_H;
    hline(top);

    let segStart = top; // awal deretan baris item (untuk garis tegak)
    const closeSegment = (end: number) => {
      if (end > segStart) for (let i = 1; i < COLS.length - 1; i++) vline(COLS[i], segStart, end);
    };
    for (const row of rows) {
      if (row.kind === 'group') {
        closeSegment(top);
        page.drawRectangle({ x: LEFT, y: Y(top + ROW_H), width: RIGHT - LEFT, height: ROW_H, color: rgb(...GROUP_BG) });
        center(row.kantor.toUpperCase(), LEFT, RIGHT, top + 11.5, bold, 8.5);
        top += ROW_H;
        segStart = top;
      } else {
        const it = row.item;
        center(String(it.no), COLS[0], COLS[1], top + 11.5, font, 8.5);
        fit(it.nama, COLS[1], COLS[2], top + 12, font, 8);
        fit(it.kantor, COLS[2], COLS[3], top + 11.5, font, 8.5);
        fit(it.alat, COLS[3], COLS[4], top + 11.5, font, 8.5);
        fit(it.jenis, COLS[4], COLS[5], top + 11.5, font, 8.5);
        center(it.stokProgram, COLS[5], COLS[6], top + 11.5, font, 8.5);
        center(it.stokFisik, COLS[6], COLS[7], top + 11.5, font, 8.5);
        top += ROW_H;
      }
      hline(top);
    }
    closeSegment(top);
    vline(LEFT, tableTop, top);
    vline(RIGHT, tableTop, top);

    // Kaki halaman
    text(`Sumber: ${report.source}`, LEFT, 822.04, font, 8);
    const pg = `Halaman ${pi + 1}`;
    text(pg, RIGHT - width(pg, font, 8), 822.04, font, 8);
  });

  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
