import { parseHtmlRows } from './htmlTable';

/**
 * Pembaca 8 file ekspor bulanan sistem Brighton untuk Laporan WS (Finance):
 *  1 Rincian Closing Per PA · 2 Report Written · 3 Total GC Written Team Under BM · 4 Report Written (settled)
 *  5 Total GC Settled Team Under BM · 6 Laporan Master Principal · 7 Report Komisi Leader
 *  8 Perhitungan Sender & Receiver Connecting
 * Semua angka diambil apa adanya dari file; tidak ada nilai yang ditebak.
 */

export type WsSlot = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const WS_SLOTS: { slot: WsSlot; label: string }[] = [
  { slot: 1, label: 'Rincian Closing Per PA' },
  { slot: 2, label: 'Report Written' },
  { slot: 3, label: 'Total GC Written Team Under BM' },
  { slot: 4, label: 'Report Written (Settled)' },
  { slot: 5, label: 'Total GC Settled Team Under BM' },
  { slot: 6, label: 'Laporan Master Principal' },
  { slot: 7, label: 'Report Komisi Leader' },
  { slot: 8, label: 'Perhitungan Sender & Receiver Connecting' }
];

/** Nomor file dari awal nama file, mis. "3. Total GC ..." → 3. */
export function slotFromFileName(name: string): WsSlot | null {
  const base = name.replace(/^.*[\\/]/, '').replace(/^[0-9a-f]{8}-/i, '');
  const m = /^\s*([1-8])\s*[._\-\s]/.exec(base);
  return m ? (Number(m[1]) as WsSlot) : null;
}

/* ------------------------------------------------------------ nilai */

/** "1,050,000,000" → 1050000000 · "50.00%" → 0.5 · "" → null. */
export function num(text: string | undefined): number | null {
  const t = (text ?? '').replace(/\s+/g, '').replace(/,/g, '');
  if (!t || t === '-') return null;
  if (t.endsWith('%')) {
    const n = Number(t.slice(0, -1));
    return Number.isFinite(n) ? Math.round((n / 100) * 1e10) / 1e10 : null;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12
};

/** "06 Aug 2026" → "2026-08-06"; selain itu null. */
export function isoDate(text: string | undefined): string | null {
  const m = /^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{4})$/.exec((text ?? '').trim());
  if (!m) return null;
  const mon = MONTHS[m[2].toLowerCase()];
  return mon ? `${m[3]}-${String(mon).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

/** Nama kolom unik: "%" kedua menjadi "%2", dst. */
function uniqueHeader(row: string[]): string[] {
  const seen = new Map<string, number>();
  return row.map((h) => {
    const n = (seen.get(h) ?? 0) + 1;
    seen.set(h, n);
    return n === 1 ? h : `${h}${n}`;
  });
}

const nonEmpty = (row: string[]) => row.filter((c) => c !== '');

/* ------------------------------------------------- laporan bersection */

export type Rec = Record<string, string>;

export interface Section {
  title: string;
  header: string[];
  rows: Rec[];
  /** Subtotal Commission bagian ini menurut file (baris tanpa tanggal setelah data). */
  fileSubtotal: number | null;
}

export interface SectionedReport {
  office: string;
  sections: Section[];
  /** Total "Commission" dari baris Grand Total / subtotal file (untuk pengecekan). */
  fileTotalCommission: number | null;
}

/** Jenis bagian: KPR, Lead Agent, atau utama (Listing/Selling, Master, dll.). */
export function sectionKind(title: string): 'kpr' | 'lead' | 'main' {
  if (/\bKPR\b/i.test(title)) return 'kpr';
  if (/LEAD/i.test(title)) return 'lead';
  return 'main';
}

/** File 2, 4, 6, 7, 8: judul bagian → baris judul kolom → baris data (diawali Tgl Realisasi). */
export function parseSectioned(html: string): SectionedReport {
  const rows = parseHtmlRows(html);
  let office = '';
  let title = '';
  let current: Section | null = null;
  const sections: Section[] = [];
  let grand: number | null = null;
  let subtotalSum = 0;
  let hasSubtotal = false;
  for (const row of rows) {
    const cells = nonEmpty(row);
    if (cells.length === 0) continue;
    const first = cells[0];
    if (/^OFFICE ID\s*:/i.test(first)) continue;
    if (/^OFFICE\s*:/i.test(first)) {
      office = first.replace(/^OFFICE\s*:\s*/i, '').trim();
      continue;
    }
    if (row[0] === 'Tgl Realisasi') {
      current = { title, header: uniqueHeader(row), rows: [], fileSubtotal: null };
      sections.push(current);
      continue;
    }
    if (cells.length === 1 || (new Set(cells).size === 1 && cells.length > 3)) {
      if (/^grand total$/i.test(first)) continue;
      if (first.toLowerCase() !== 'nan') title = first;
      continue;
    }
    if (/^grand total$/i.test(row[0] ?? '')) {
      if (current) {
        const i = current.header.indexOf('Commission') >= 0 ? current.header.indexOf('Commission') : current.header.indexOf('Comm');
        if (i >= 0) grand = num(row[i]);
      }
      continue;
    }
    if (!current) continue;
    // Baris data = salah satu dari Tgl Realisasi / Tgl Lapor / Tgl Closing berisi tanggal
    // (closing yang belum direalisasi tidak punya Tgl Realisasi, tetapi tetap dihitung di total file).
    if (isoDate(row[0]) || isoDate(row[1]) || isoDate(row[2])) {
      const rec: Rec = {};
      current.header.forEach((h, i) => (rec[h] = row[i] ?? ''));
      current.rows.push(rec);
    } else {
      // Baris subtotal bagian (tanpa tanggal).
      const i = current.header.indexOf('Commission') >= 0 ? current.header.indexOf('Commission') : current.header.indexOf('Comm');
      const v = i >= 0 ? num(row[i]) : null;
      if (v !== null) {
        current.fileSubtotal = v;
        subtotalSum += v;
        hasSubtotal = true;
      }
    }
  }
  return { office, sections, fileTotalCommission: grand ?? (hasSubtotal ? subtotalSum : null) };
}

/* ----------------------------------------------- 1 Rincian Closing per PA */

export interface PaClosing {
  property: string;
  komisi: number | null;
  komisiPct: number | null;
  koor: number | null;
  koorPct: number | null;
  type: string;
}

export interface PaBlock {
  name: string;
  closings: PaClosing[];
}

export interface PerPaReport {
  office: string;
  agents: PaBlock[];
  fileTotalKomisi: number | null;
  fileTotalKoor: number | null;
}

export function parsePerPa(html: string): PerPaReport {
  const rows = parseHtmlRows(html);
  const head = rows.find((r) => r[0] === 'No' && r.includes('Nama'));
  if (!head) throw new Error('Kolom "No" & "Nama" tidak ditemukan.');
  const H = uniqueHeader(head);
  const col = (name: string) => {
    const i = H.indexOf(name);
    if (i < 0) throw new Error(`Kolom "${name}" tidak ditemukan.`);
    return i;
  };
  const iName = col('Nama');
  const iOffice = col('Kantor');
  const iProp = col('Properti');
  const iType = col('Tipe');
  const iKom = col('Komisi (Rp.)');
  const iKomP = col('Komisi (%)');
  const iKoor = col('KOOR (Rp.)');
  const iKoorP = col('KOOR (%)');
  const agents: PaBlock[] = [];
  let office = '';
  let totalKom: number | null = null;
  let totalKoor: number | null = null;
  for (const row of rows) {
    if (row === head || row.length < iKoorP) continue;
    const name = row[iName] ?? '';
    if (/^TOTAL ALL$/i.test(name)) {
      totalKom = num(row[iKom]);
      totalKoor = num(row[iKoor]);
      continue;
    }
    if (/^TOTAL$/i.test(name)) continue;
    if (!row[iProp]) continue;
    if (name) {
      agents.push({ name, closings: [] });
      if (!office && row[iOffice]) office = row[iOffice];
    }
    const cur = agents[agents.length - 1];
    if (!cur) continue;
    cur.closings.push({
      property: row[iProp],
      type: row[iType] ?? '',
      komisi: num(row[iKom]),
      komisiPct: num(row[iKomP]),
      koor: num(row[iKoor]),
      koorPct: num(row[iKoorP])
    });
  }
  return { office, agents, fileTotalKomisi: totalKom, fileTotalKoor: totalKoor };
}

/* ------------------------------------- 3 & 5 Total GC Team Under BM */

export interface TeamMember {
  name: string;
  gc: number | null;
  omset: number | null;
}

export interface TeamBlock {
  name: string;
  jabatan: string;
  gcPribadi: number | null;
  omsetPribadi: number | null;
  members: TeamMember[];
}

export interface TeamReport {
  blocks: TeamBlock[];
  fileTotalGcAb: number | null;
}

export function parseTeam(html: string): TeamReport {
  const rows = parseHtmlRows(html);
  const head = rows.find((r) => r[0] === 'NO' || r.includes('Nama PA'));
  if (!head) throw new Error('Kolom "Nama PA" tidak ditemukan.');
  const H = uniqueHeader(head);
  const col = (name: string) => {
    const i = H.indexOf(name);
    if (i < 0) throw new Error(`Kolom "${name}" tidak ditemukan.`);
    return i;
  };
  const iNo = col('NO');
  const iName = col('Nama PA');
  const iJab = col('Jabatan');
  const iGcP = col('GC Pribadi');
  const iGcAb = col('GC AB');
  const iOmP = col('Omset Pribadi');
  const iOmAb = col('Omset AB');
  const iCabang = col('Cabang');
  const blocks: TeamBlock[] = [];
  let total: number | null = null;
  for (const row of rows) {
    if (row === head) continue;
    const name = row[iName] ?? '';
    if (/^TOTAL$/i.test(row[iNo] ?? '') || /^TOTAL$/i.test(name)) {
      total = num(row[iGcAb]);
      continue;
    }
    if (/Total Anak Buah/i.test(row[iCabang] ?? '') || /Total Anak Buah/i.test(row.join(' '))) continue;
    if (!name) continue;
    if (row[iNo] && /^\d+$/.test(row[iNo])) {
      blocks.push({ name, jabatan: row[iJab] ?? '', gcPribadi: num(row[iGcP]), omsetPribadi: num(row[iOmP]), members: [] });
      continue;
    }
    const cur = blocks[blocks.length - 1];
    if (cur) cur.members.push({ name, gc: num(row[iGcAb]), omset: num(row[iOmAb]) });
  }
  return { blocks, fileTotalGcAb: total };
}

/* --------------------------------------------- 7 Report Komisi Leader */

/** Bagian "BUSINESS MANAGER <NAMA> <KODE KANTOR>" → nama BM, mis. "ALBERT (STGS)". */
export function bmNameOf(title: string): string | null {
  const m = /^BUSINESS MANAGER\s+(.+?)(?:\s+[A-Z]{2,6})?$/i.exec(title.trim());
  return m ? m[1].trim() : null;
}

/* ------------------------------------------------------------- umum */

/** Unit dari nama kantor: "Brighton Gading Harapan Indah, Bekasi - (GDHI)" → "GADING". */
export function unitOf(office: string): string {
  const m = /Brighton\s+([A-Za-z]+)/i.exec(office);
  return (m?.[1] ?? office.split(/\s+/)[0] ?? '').toUpperCase();
}

const BULAN = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];

/** Bulan laporan = bulan Tgl Realisasi yang paling sering muncul. */
export function periodOf(dates: string[]): { month: string; year: number } | null {
  const count = new Map<string, number>();
  for (const d of dates) if (d) count.set(d.slice(0, 7), (count.get(d.slice(0, 7)) ?? 0) + 1);
  const best = [...count.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];
  if (!best) return null;
  const [y, m] = best[0].split('-').map(Number);
  return { month: BULAN[m - 1], year: y };
}

export { BULAN };
