/** Laporan cek stok banner & plank: baca ekspor "request-bannerplank" (.xls/.xlsx) dan susun per kantor. */
import { cellAt, type GridSheet } from '../../utils/xlsxGrid';

export interface BannerItem {
  no: number;
  nama: string;
  kantor: string;
  alat: string;
  jenis: string;
  stokProgram: string;
  stokFisik: string;
}

export interface BannerReport {
  items: BannerItem[];
  totalProgram: number;
  source: string; // nama file tanpa ekstensi
  date: Date;
}

export type ReportRow = { kind: 'group'; kantor: string } | { kind: 'item'; item: BannerItem };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** "JULI (RKYA) - Brighton One Cibubur, Jawa Barat (ONECB)" → "JULI (RKYA)". */
export function agentName(raw: string): string {
  const t = raw.trim();
  const m = /^(.*?\([^)]+\))\s+-\s+/.exec(t);
  if (m) return m[1].trim();
  const i = t.indexOf(' - ');
  return i > 0 ? t.slice(0, i).trim() : t;
}

const numText = (v: string) => {
  const t = v.trim();
  if (!t) return '';
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : t;
};

/** Cari baris judul (No, Nama, Kantor, Alat, Jenis, Stok Program, Stok Fisik) lalu ambil semua baris bernomor. */
export function parseBannerSheet(sheet: GridSheet): BannerItem[] {
  const want = { no: 'no', nama: 'nama', kantor: 'kantor', alat: 'alat', jenis: 'jenis', program: 'stok program', fisik: 'stok fisik' } as const;
  for (let r = 1; r <= Math.min(sheet.maxRow, 30); r++) {
    const col: Partial<Record<keyof typeof want, number>> = {};
    for (let c = 1; c <= sheet.maxCol; c++) {
      const v = norm(cellAt(sheet, r, c)?.value ?? '');
      for (const [k, label] of Object.entries(want) as [keyof typeof want, string][]) if (v === label && col[k] === undefined) col[k] = c;
    }
    if (col.no && col.nama && col.kantor && col.alat && col.jenis && col.program && col.fisik) {
      const items: BannerItem[] = [];
      for (let row = r + 1; row <= sheet.maxRow; row++) {
        const no = Number((cellAt(sheet, row, col.no)?.value ?? '').trim());
        const nama = cellAt(sheet, row, col.nama)?.value ?? '';
        if (!Number.isInteger(no) || no <= 0 || !nama.trim()) continue; // baris mutasi (lanjutan) dilewati
        const get = (c: number) => (cellAt(sheet, row, c)?.value ?? '').trim();
        items.push({
          no,
          nama: agentName(nama),
          kantor: get(col.kantor),
          alat: get(col.alat),
          jenis: get(col.jenis),
          stokProgram: numText(get(col.program)),
          stokFisik: numText(get(col.fisik))
        });
      }
      return items;
    }
  }
  throw new Error('Kolom No, Nama, Kantor, Alat, Jenis, Stok Program, dan Stok Fisik tidak ditemukan. Pastikan file adalah ekspor request banner & plank.');
}

/** Tanggal dari nama file "request-bannerplank-20261203081113"; bila tidak ada, hari ini. */
export function dateFromName(name: string, today = new Date()): Date {
  const m = /(20\d{2})(\d{2})(\d{2})\d{0,6}/.exec(name);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (d.getMonth() === Number(m[2]) - 1) return d;
  }
  return today;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const longDate = (d: Date) => `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
/** "Cek_Stok_Banner_Plank_3_Des_2026.pdf" */
export const reportFileName = (d: Date) => `Cek_Stok_Banner_Plank_${d.getDate()}_${BULAN3[d.getMonth()]}_${d.getFullYear()}.pdf`;

export function buildReport(items: BannerItem[], fileName: string, today = new Date()): BannerReport {
  const source = fileName.replace(/\.[^.]+$/, '');
  const totalProgram = items.reduce((n, it) => n + (Number(it.stokProgram) || 0), 0);
  return { items, totalProgram, source, date: dateFromName(source, today) };
}

/** Baris tabel: judul kantor setiap kali kantor berganti, lalu item-itemnya (urutan sesuai file). */
export function reportRows(items: BannerItem[]): ReportRow[] {
  const rows: ReportRow[] = [];
  let last: string | null = null;
  for (const item of items) {
    if (item.kantor !== last) {
      rows.push({ kind: 'group', kantor: item.kantor });
      last = item.kantor;
    }
    rows.push({ kind: 'item', item });
  }
  return rows;
}

/** Bagi baris ke halaman: halaman 1 muat 37 baris (ada judul), halaman berikutnya 40 baris. */
export function paginate<T>(rows: T[], first = 37, rest = 40): T[][] {
  const pages: T[][] = [];
  let i = 0;
  while (i < rows.length) {
    const n = pages.length === 0 ? first : rest;
    pages.push(rows.slice(i, i + n));
    i += n;
  }
  return pages.length ? pages : [[]];
}
