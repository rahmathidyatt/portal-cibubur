/**
 * Report Banner per bisnis unit: file request banner & plank dipecah per kantor.
 * Lembar Excel dipotong langsung dari file asli (kolom, mutasi, sel gabungan, gaya tetap sama),
 * nomor diulang dari 1, dan daftar teks hanya memuat isi unit itu sendiri (nama agen unit lain tidak ikut).
 */
import JSZip from 'jszip';
import { cellAt, readXlsxGrid, type GridSheet } from '../../utils/xlsxGrid';
import { agentName, dateFromName, type BannerItem } from './bannerReport';

export interface UnitBlock {
  kantor: string;
  /** Nomor baris Excel (1-based) milik unit ini, termasuk baris mutasi lanjutan. */
  rows: number[];
  items: BannerItem[];
}

export interface UnitSplit {
  headerRows: number; // jumlah baris judul (1 atau 2)
  units: UnitBlock[];
  date: Date;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** "Brighton Max Cibubur" → "Max"; nama lain dibiarkan. */
export function unitName(kantor: string): string {
  const m = /^brighton\s+(.+?)(\s+cibubur)?$/i.exec(kantor.trim());
  return m ? m[1].trim() : kantor.trim();
}

/** "Report Banner Max HUB Cibubur per 04 Desember 2026" */
export function unitTitle(kantor: string, date: Date): string {
  return `Report Banner ${unitName(kantor)} HUB Cibubur per ${String(date.getDate()).padStart(2, '0')} ${BULAN[date.getMonth()]} ${date.getFullYear()}`;
}

/** Kelompokkan baris sheet per kantor (urutan sesuai file). */
export function splitSheet(sheet: GridSheet, fileName: string, today = new Date()): UnitSplit {
  let headerRow = 0;
  const col: Record<string, number> = {};
  for (let r = 1; r <= Math.min(sheet.maxRow, 20) && !headerRow; r++) {
    const found: Record<string, number> = {};
    for (let c = 1; c <= sheet.maxCol; c++) {
      const v = norm(cellAt(sheet, r, c)?.value ?? '');
      if (['no', 'nama', 'kantor', 'alat', 'jenis', 'stok program', 'stok fisik'].includes(v) && !(v in found)) found[v] = c;
    }
    if (Object.keys(found).length === 7) {
      headerRow = r;
      Object.assign(col, found);
    }
  }
  if (!headerRow) throw new Error('Kolom No, Nama, Kantor, Alat, Jenis, Stok Program, dan Stok Fisik tidak ditemukan.');
  // Baris kedua judul (Tanggal / Masuk / Keluar / Keterangan) bila ada.
  let headerRows = headerRow;
  const next = headerRow + 1;
  const nextNo = (cellAt(sheet, next, col.no)?.value ?? '').trim();
  if (!nextNo && [...Array(sheet.maxCol)].some((_, i) => (cellAt(sheet, next, i + 1)?.value ?? '').trim())) headerRows = next;

  const units: UnitBlock[] = [];
  const byKantor = new Map<string, UnitBlock>();
  let current: UnitBlock | null = null;
  for (let r = headerRows + 1; r <= sheet.maxRow; r++) {
    const noText = (cellAt(sheet, r, col.no)?.value ?? '').trim();
    const no = Number(noText);
    if (noText && Number.isInteger(no) && no > 0) {
      const get = (c: number) => (cellAt(sheet, r, c)?.value ?? '').trim();
      const kantor = get(col.kantor);
      let unit = byKantor.get(kantor);
      if (!unit) {
        unit = { kantor, rows: [], items: [] };
        byKantor.set(kantor, unit);
        units.push(unit);
      }
      current = unit;
      unit.items.push({
        no: unit.items.length + 1,
        nama: agentName(get(col.nama)),
        kantor,
        alat: get(col.alat),
        jenis: get(col.jenis),
        stokProgram: get(col['stok program']),
        stokFisik: get(col['stok fisik'])
      });
      unit.rows.push(r);
    } else if (current) {
      // Baris mutasi lanjutan milik item sebelumnya (bila ada isinya).
      const any = [...Array(sheet.maxCol)].some((_, i) => (cellAt(sheet, r, i + 1)?.value ?? '').trim());
      if (any) current.rows.push(r);
    }
  }
  return { headerRows, units, date: dateFromName(fileName.replace(/\.[^.]+$/, ''), today) };
}

const ref = (col: string, row: number) => `${col}${row}`;
const parseRef = (r: string) => {
  const m = /^([A-Z]+)(\d+)$/.exec(r)!;
  return { col: m[1], row: Number(m[2]) };
};

interface SourceBook {
  zip: JSZip;
  sheetPath: string;
  sheetXml: string;
  strings: string[]; // <si>…</si> mentah
}

async function openSource(bytes: ArrayBuffer | Uint8Array): Promise<SourceBook> {
  const zip = await JSZip.loadAsync(bytes);
  const wb = (await zip.file('xl/workbook.xml')?.async('string')) ?? '';
  const rels = (await zip.file('xl/_rels/workbook.xml.rels')?.async('string')) ?? '';
  const rid = /<sheet\b[^>]*\br:id="([^"]+)"/.exec(wb)?.[1];
  const target = rid ? new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1] ?? /Target="([^"]+)"[^>]*Id="${rid}"/.exec(rels)?.[1] : undefined;
  const sheetPath = target ? `xl/${target.replace(/^\/?xl\//, '').replace(/^\//, '')}` : 'xl/worksheets/sheet1.xml';
  const sheetXml = await zip.file(sheetPath)?.async('string');
  if (!sheetXml) throw new Error('Lembar Excel tidak ditemukan.');
  const sst = (await zip.file('xl/sharedStrings.xml')?.async('string')) ?? '';
  const strings = [...sst.matchAll(/<si>[\s\S]*?<\/si>|<si\/>/g)].map((m) => m[0]);
  return { zip, sheetPath, sheetXml, strings };
}

/** Buat Excel satu unit dari file asli. */
async function buildUnitXlsx(src: SourceBook, grid: GridSheet, headerRows: number, unit: UnitBlock): Promise<Uint8Array> {
  const rowXml = new Map<number, string>();
  for (const m of src.sheetXml.matchAll(/<row\b[^>]*\br="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) rowXml.set(Number(m[1]), m[0]);

  // Baris lama → baris baru.
  const map = new Map<number, number>();
  for (let r = 1; r <= headerRows; r++) map.set(r, r);
  unit.rows.forEach((r, i) => map.set(r, headerRows + i + 1));
  const starts = new Set<number>();
  let n = 0;
  const startNo = new Map<number, number>();
  for (const r of unit.rows) {
    const xml = rowXml.get(r) ?? '';
    if (/<c\b[^>]*\br="A\d+"[^>]*>\s*<v>\s*\d+\s*<\/v>/.test(xml)) {
      starts.add(r);
      startNo.set(r, ++n);
    }
  }

  // Teks bersama: hanya yang dipakai, diberi nomor baru.
  const used = new Map<number, number>();
  const strings: string[] = [];
  const remapString = (i: number) => {
    let j = used.get(i);
    if (j === undefined) {
      j = strings.length;
      used.set(i, j);
      strings.push(src.strings[i] ?? '<si><t></t></si>');
    }
    return j;
  };

  const rows: string[] = [];
  for (const [oldRow, newRow] of [...map.entries()].sort((a, b) => a[1] - b[1])) {
    let xml = rowXml.get(oldRow);
    if (!xml) continue;
    xml = xml.replace(/(<row\b[^>]*\br=")\d+(")/, `$1${newRow}$2`);
    xml = xml.replace(/<c\b([^>]*?)\br="([A-Z]+)\d+"([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g, (_all, pre: string, c: string, post: string, tail: string, inner?: string) => {
      const attrs = `${pre}r="${c}${newRow}"${post}`;
      if (inner === undefined) return `<c${attrs}${tail}`;
      let body = inner;
      if (/\bt="s"/.test(attrs)) body = body.replace(/<v>(\d+)<\/v>/, (_m, v: string) => `<v>${remapString(Number(v))}</v>`);
      if (c === 'A' && starts.has(oldRow)) body = body.replace(/<v>[^<]*<\/v>/, `<v>${startNo.get(oldRow)}</v>`);
      return `<c${attrs}>${body}</c>`;
    });
    rows.push(xml);
  }
  const lastRow = headerRows + unit.rows.length;

  // Sel gabungan: hanya yang seluruh barisnya ikut dan tetap berurutan.
  const merges: string[] = [];
  for (const m of src.sheetXml.matchAll(/<mergeCell\b[^>]*\bref="([A-Z]+\d+)(?::([A-Z]+\d+))?"[^>]*\/>/g)) {
    const a = parseRef(m[1]);
    const b = m[2] ? parseRef(m[2]) : a;
    const na = map.get(a.row);
    const nb = map.get(b.row);
    if (na === undefined || nb === undefined || nb - na !== b.row - a.row) continue;
    merges.push(`<mergeCell ref="${ref(a.col, na)}${m[2] ? `:${ref(b.col, nb)}` : ''}"/>`);
  }

  let sheet = src.sheetXml.replace(/<sheetData>[\s\S]*?<\/sheetData>|<sheetData\/>/, `<sheetData>${rows.join('')}</sheetData>`);
  sheet = sheet.replace(/<mergeCells\b[^>]*>[\s\S]*?<\/mergeCells>/, merges.length ? `<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>` : '');
  sheet = sheet.replace(/(<dimension\b[^>]*\bref="[A-Z]+\d+:[A-Z]+)\d+(")/, `$1${lastRow}$2`);
  sheet = sheet.replace(/<selection\b[^>]*\/>/, '<selection activeCell="A1" sqref="A1"/>');
  // Lebar kolom menyesuaikan isi unit (seperti file per unit dari sistem).
  const keep = [...map.keys()];
  sheet = sheet.replace(/<col\b([^>]*?)\bmin="(\d+)"([^>]*?)\bwidth="[\d.]+"/g, (all, a: string, min: string, b: string) => {
    const c = Number(min);
    const len = Math.max(0, ...keep.map((r) => (cellAt(grid, r, c)?.value ?? '').length));
    return len ? `<col${a}min="${min}"${b}width="${Math.max(3, Math.round(len * 1.2))}"` : all;
  });

  const zip = new JSZip();
  for (const [path, file] of Object.entries(src.zip.files)) {
    if (file.dir) continue;
    if (path === src.sheetPath) zip.file(path, sheet);
    else if (path === 'xl/sharedStrings.xml')
      zip.file(
        path,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${strings.length}" uniqueCount="${strings.length}">${strings.join('')}</sst>`
      );
    else zip.file(path, await file.async('uint8array'));
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export interface UnitWorkbookSet {
  split: UnitSplit;
  build: (unit: UnitBlock) => Promise<Uint8Array>;
}

/** Baca file request lalu siapkan pembuat Excel per unit. */
export async function openUnitWorkbooks(bytes: ArrayBuffer | Uint8Array, fileName: string, today = new Date()): Promise<UnitWorkbookSet> {
  const sheets = await readXlsxGrid(bytes);
  const split = splitSheet(sheets[0], fileName, today);
  const src = await openSource(bytes);
  return { split, build: (unit) => buildUnitXlsx(src, sheets[0], split.headerRows, unit) };
}
