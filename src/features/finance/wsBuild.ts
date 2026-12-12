import { XSheet, ref, type XStyle } from './xlsxStyled';
import {
  isoDate,
  num,
  sectionKind,
  bmNameOf,
  type PerPaReport,
  type Rec,
  type Section,
  type SectionedReport,
  type TeamReport
} from './wsParse';

/**
 * Menyusun Laporan WS (format "3A. Laporan WS <UNIT> <BULAN> <TAHUN>") dari 8 file ekspor.
 * Urutan & isi sheet mengikuti contoh laporan kantor; sheet lama yang tersembunyi tidak disertakan.
 */

export interface WsInput {
  unit: string;
  month: string;
  year: number;
  bestMe: 'auto' | 'kosong';
  perPa?: PerPaReport; // 1
  written?: SectionedReport; // 2
  teamWritten?: TeamReport; // 3
  settled?: SectionedReport; // 4
  teamSettled?: TeamReport; // 5
  master?: SectionedReport; // 6
  leader?: SectionedReport; // 7
  connecting?: SectionedReport; // 8
}

export interface WsCheck {
  ok: boolean;
  text: string;
}

export interface WsResult {
  sheets: XSheet[];
  checks: WsCheck[];
  fileName: string;
}

/* --------------------------------------------------------------- gaya */

const NF_ACC = '_-* #,##0_-;\\-* #,##0_-;_-* "-"_-;_-@_-';
const NF_ACC2 = '_(* #,##0.00_);_(* \\(#,##0.00\\);_(* "-"_);_(@_)';
const NF_ACC0 = '_(* #,##0_);_(* \\(#,##0\\);_(* "-"??_);_(@_)';
const NF_DATE = 'd-mmm-yy';

const PEACH = 'FAD5B5'; // aksen oranye 60%
const PEACH_DARK = 'FAC090'; // aksen oranye 40%
const LILAC = 'B3A2C7'; // aksen ungu 40%
const ROSE = 'F2DCDB'; // aksen merah 80%
const SAND = 'DDD9C4'; // latar 2, 10% lebih gelap
const SKY = 'ADD8E6';
const LIME = '92D050';
const GREEN = '00B050';
const INK = '333333';

const st = (s: XStyle): XStyle => s;

/* ----------------------------------------------------------- utilitas */

const n0 = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const round = (v: number) => Math.round(v * 1e6) / 1e6;
const sum = (xs: (number | null | undefined)[]) => round(xs.reduce<number>((a, b) => a + n0(b), 0));

/** Nilai sel dari teks file: tanggal, angka/persen, atau teks. */
function cellValue(text: string, kind: 'date' | 'num' | 'text'): { v?: string | number | null; date?: string } {
  if (kind === 'date') {
    const d = isoDate(text);
    return d ? { date: d } : { v: text || null };
  }
  if (kind === 'num') return { v: num(text) };
  return { v: text || null };
}

/** Perkiraan tinggi baris untuk teks yang dibungkus (Excel/LibreOffice tidak selalu menyesuaikan sendiri). */
function fitHeight(texts: { text: string; width: number }[], size: number): number | null {
  const lines = Math.max(
    1,
    ...texts.map(({ text, width }) => (text ? Math.ceil((text.length * (size / 10)) / Math.max(4, width * 1.05)) : 1))
  );
  return lines > 1 ? Math.round(lines * size * 1.35 + 4) : null;
}

const officeShort = (unit: string) => `Brighton ${unit.charAt(0)}${unit.slice(1).toLowerCase()}`;

/* ============================================================ 1 Gross Comm */

function grossComm(inp: WsInput, checks: WsCheck[]): XSheet {
  const ws = new XSheet('Gross Comm');
  ws.zoom = 70;
  [6, 24.7, 58.9, 21, 17.7, 21, 17.7, 14, 4, 6, 17.3, 15, 20.9, 12, 12, 24, 14].forEach((w, i) => ws.width(i + 1, w));
  const head = st({ size: 12, bold: true, border: 'lrtb', h: 'center', v: 'center' });
  ws.set(1, 1, { v: 'Office', s: { size: 12, bold: true, h: 'left' } });
  ws.set(1, 2, { v: `: BRIGHTON ${inp.unit}`, s: { size: 12, bold: true, h: 'left' } });
  ws.set(2, 1, { v: 'Month', s: { size: 12, bold: true, h: 'left' } });
  ws.set(2, 2, { v: `: ${inp.month} ${inp.year}`, s: { size: 12, bold: true, h: 'left' } });

  ws.set(4, 1, { v: 'No.', s: head });
  ws.merge(4, 1, 5, 1, head);
  ws.set(4, 2, { v: 'Sales Person', s: head });
  ws.merge(4, 2, 5, 2, head);
  ws.set(4, 3, { v: 'Property', s: head });
  ws.merge(4, 3, 5, 3, head);
  ws.set(4, 4, { v: 'COMMISION', s: head });
  ws.merge(4, 4, 4, 5, head);
  ws.set(4, 6, { v: 'Koor', s: head });
  ws.merge(4, 6, 4, 7, head);
  ws.set(4, 8, { v: 'CC', s: head });
  ws.merge(4, 8, 5, 8, head);
  ['Rp', 'QTY', 'Rp', 'QTY'].forEach((t, i) => ws.set(5, 4 + i, { v: t, s: head }));

  const body = st({ font: 'Arial', size: 11, border: 'lrtb', h: 'center', v: 'center' });
  const money = st({ ...body, numFmt: NF_ACC, color: INK });
  const qty = st({ ...body, numFmt: NF_ACC2 });
  const subS = st({ ...body, bold: true, fill: PEACH, numFmt: NF_ACC });
  const subQ = st({ ...subS, numFmt: NF_ACC2 });

  const agents = inp.perPa?.agents ?? [];
  let r = 6;
  const subRows: number[] = [];
  agents.forEach((a, i) => {
    const start = r;
    a.closings.forEach((c, k) => {
      ws.set(r, 1, { v: k === 0 ? i + 1 : null, s: body });
      ws.set(r, 2, { v: k === 0 ? a.name : null, s: { ...body, color: INK } });
      ws.set(r, 3, { v: c.property, s: { ...body, wrap: true } });
      ws.set(r, 4, { v: c.komisi || null, s: money });
      ws.set(r, 5, { v: c.komisi ? c.komisiPct : null, s: qty });
      ws.set(r, 6, { v: c.koor || null, s: money });
      ws.set(r, 7, { v: c.koor ? c.koorPct : null, s: qty });
      ws.set(r, 8, { s: money });
      const h = fitHeight([{ text: c.property, width: 58.9 }, { text: k === 0 ? a.name : '', width: 24.7 }], 11);
      if (h) ws.height(r, h);
      r++;
    });
    const end = r - 1;
    for (let c = 1; c <= 3; c++) ws.set(r, c, { s: { ...body, fill: PEACH } });
    const vals = [
      sum(a.closings.map((c) => c.komisi)),
      sum(a.closings.map((c) => (c.komisi ? c.komisiPct : 0))),
      sum(a.closings.map((c) => c.koor)),
      sum(a.closings.map((c) => (c.koor ? c.koorPct : 0))),
      0
    ];
    vals.forEach((v, k) =>
      ws.set(r, 4 + k, { f: `SUM(${ref(start, 4 + k)}:${ref(end, 4 + k)})`, v, s: k % 2 === 1 ? subQ : subS })
    );
    subRows.push(r);
    r += 1;
  });

  const totalRow = r + 1;
  const totS = st({ font: 'Arial', size: 11, bold: true, fill: LIME, border: 'lrtb', h: 'center', v: 'center' });
  ws.set(totalRow, 1, { v: 'TOTAL GROSS COM ME', s: totS });
  ws.merge(totalRow, 1, totalRow, 3, totS);
  for (let c = 4; c <= 8; c++) {
    const v = sum(subRows.map((row) => ws.get(row, c)?.v as number));
    ws.set(totalRow, c, {
      f: subRows.length ? subRows.map((row) => ref(row, c)).join('+') : '0',
      v,
      s: { ...totS, numFmt: c === 5 || c === 7 ? NF_ACC2 : NF_ACC }
    });
  }

  // Cek terhadap baris TOTAL ALL di file.
  if (inp.perPa) {
    const kom = sum(agents.flatMap((a) => a.closings.map((c) => c.komisi)));
    const koor = sum(agents.flatMap((a) => a.closings.map((c) => c.koor)));
    const fk = inp.perPa.fileTotalKomisi;
    const fo = inp.perPa.fileTotalKoor;
    checks.push({
      ok: (fk === null || fk === kom) && (fo === null || fo === koor),
      text: `Gross Comm: total komisi Rp${kom.toLocaleString('id-ID')} & koor Rp${koor.toLocaleString('id-ID')}${
        fk !== null ? ` (file: Rp${fk.toLocaleString('id-ID')} & Rp${n0(fo).toLocaleString('id-ID')})` : ''
      }`
    });
  }

  // Best ME by Commission / Quantity.
  type Rank = { name: string; gc: number; koor: number; qty: number; qtyKoor: number; total: number };
  const ranks: Rank[] = agents.map((a) => {
    const gc = sum(a.closings.map((c) => c.komisi));
    const koor = sum(a.closings.map((c) => c.koor));
    return {
      name: a.name,
      gc,
      koor,
      qty: sum(a.closings.map((c) => (c.komisi ? c.komisiPct : 0))),
      qtyKoor: sum(a.closings.map((c) => (c.koor ? c.koorPct : 0))),
      total: round(gc + koor)
    };
  });
  const byComm = [...ranks].sort((a, b) => b.total - a.total || b.qty + b.qtyKoor - (a.qty + a.qtyKoor) || a.name.localeCompare(b.name));
  const byQty = [...ranks].sort((a, b) => b.qty + b.qtyKoor - (a.qty + a.qtyKoor) || b.total - a.total || a.name.localeCompare(b.name));
  bestTable(ws, 3, 'BEST ME BY COMMISSION', 17, inp.bestMe === 'auto' ? byComm.slice(0, 7) : [], true);
  bestTable(ws, 19, 'BEST ME BY QUANTITY', 16, inp.bestMe === 'auto' ? byQty.slice(0, 7) : [], false);
  return ws;

  function bestTable(sheet: XSheet, titleRow: number, title: string, lastCol: number, rows: Rank[], wide: boolean) {
    sheet.set(titleRow, 10, { v: title, s: { bold: true, h: 'center' } });
    sheet.merge(titleRow, 10, titleRow, lastCol);
    const hr = titleRow + (wide ? 2 : 3);
    const hs = st({ bold: true, fill: LIME, border: 'lrtb', h: 'center', v: 'center' });
    ['No', 'Total GC', 'Koor', 'GC', 'Qty Koor', 'Qty', 'Nama', 'CC'].forEach((t, i) => sheet.set(hr, 10 + i, { v: t, s: hs }));
    const cs = st({ border: 'lrtb', h: 'center', v: 'center' });
    for (let i = 0; i < 7; i++) {
      const row = hr + 1 + i;
      const x = rows[i];
      sheet.set(row, 10, { v: i + 1, s: cs });
      sheet.set(row, 11, { v: x ? x.total : null, s: { ...cs, numFmt: '#,##0' } });
      sheet.set(row, 12, { v: x && x.koor ? x.koor : null, s: { ...cs, numFmt: '#,##0' } });
      sheet.set(row, 13, { v: x ? x.gc : null, s: { ...cs, numFmt: '#,##0' } });
      sheet.set(row, 14, { v: x && x.qtyKoor ? x.qtyKoor : null, s: { ...cs, numFmt: '#,##0.00' } });
      sheet.set(row, 15, { v: x ? x.qty : null, s: { ...cs, numFmt: '#,##0.00' } });
      sheet.set(row, 16, { v: x ? x.name : null, s: cs });
      sheet.set(row, 17, { s: cs });
    }
    const tr = hr + 8;
    const ts = st({ bold: true, fill: GREEN, border: 'lrtb', v: 'center', numFmt: '#,##0' });
    for (let c = 11; c <= 17; c++) {
      if (c === 16) {
        sheet.set(tr, c, { s: ts });
        continue;
      }
      const v = sum(Array.from({ length: 7 }, (_, i) => sheet.get(hr + 1 + i, c)?.v as number));
      sheet.set(tr, c, { f: `SUM(${ref(hr + 1, c)}:${ref(hr + 7, c)})`, v, s: c === 14 || c === 15 ? { ...ts, numFmt: '#,##0.00' } : ts });
    }
    sheet.set(tr + 2, 11, { v: 0, s: ts });
    sheet.set(tr + 2, 12, { v: 'Lead', s: ts });
    sheet.set(tr + 3, 11, { f: `${ref(tr, 11)}+${ref(tr + 2, 11)}`, v: n0(sheet.get(tr, 11)?.v as number), s: ts });
    sheet.set(tr + 3, 12, { v: 'Total GC', s: ts });
  }
}

/* ======================================================= tabel transaksi */

interface Col {
  label: string;
  key: string | ((r: Rec) => string);
  kind: 'date' | 'num' | 'text';
  width: number;
  nf?: string;
  fill?: string;
  wrap?: boolean;
  /** Dijumlah di baris TOTAL. */
  total?: boolean;
}

const get = (r: Rec, k: Col['key']) => (typeof k === 'function' ? k(r) : r[k] ?? '');

interface TableTheme {
  headFont: XStyle;
  headFill: string;
  bodyFont: XStyle;
  totalFill: string;
  /** Kolom terakhir rentang gabung label TOTAL (mis. 10 = A:J). */
  totalLabelTo: number;
  totalLabel: string;
  sectionTitle: (title: string) => XStyle;
}

/** Tulis bagian-bagian (judul, kepala kolom, baris, TOTAL). Mengembalikan baris TOTAL tiap bagian. */
function writeSections(
  ws: XSheet,
  startRow: number,
  cols: Col[],
  sections: { title: string; rows: Rec[]; blank: number }[],
  t: TableTheme
): { next: number; totals: number[] } {
  let r = startRow;
  const totals: number[] = [];
  const last = cols.length;
  sections.forEach((sec, si) => {
    if (si > 0) r += 1;
    ws.set(r, 1, { v: sec.title, s: t.sectionTitle(sec.title) });
    ws.merge(r, 1, r, last, t.sectionTitle(sec.title));
    r++;
    ws.height(r, 25.5);
    cols.forEach((c, i) =>
      ws.set(r, i + 1, { v: c.label, s: { ...t.headFont, bold: true, fill: t.headFill, border: 'lrtb', h: 'center', v: 'center', wrap: true } })
    );
    r++;
    const first = r;
    for (const row of sec.rows) {
      cols.forEach((c, i) =>
        ws.set(r, i + 1, {
          ...cellValue(get(row, c.key), c.kind),
          s: { ...t.bodyFont, border: 'lrtb', h: 'center', v: 'center', wrap: c.wrap ?? true, numFmt: c.kind === 'date' ? NF_DATE : c.nf, fill: c.fill }
        })
      );
      const h = fitHeight(
        cols.filter((c) => c.kind === 'text').map((c) => ({ text: get(row, c.key), width: c.width })),
        t.bodyFont.size ?? 10
      );
      if (h) ws.height(r, h);
      r++;
    }
    for (let k = 0; k < sec.blank; k++) {
      cols.forEach((c, i) => ws.set(r, i + 1, { s: { ...t.bodyFont, border: 'lrtb', numFmt: c.nf } }));
      r++;
    }
    const lastData = Math.max(first, r - 1);
    const ts = st({ ...t.bodyFont, bold: true, fill: t.totalFill, border: 'lrtb', h: 'center', v: 'center' });
    ws.set(r, 1, { v: t.totalLabel, s: ts });
    ws.merge(r, 1, r, t.totalLabelTo, ts);
    cols.forEach((c, i) => {
      if (i + 1 <= t.totalLabelTo) return;
      if (!c.total) {
        ws.set(r, i + 1, { s: ts });
        return;
      }
      const v = sum(sec.rows.map((row) => num(get(row, c.key))));
      ws.set(r, i + 1, { f: `SUM(${ref(first, i + 1)}:${ref(lastData, i + 1)})`, v, s: { ...ts, numFmt: c.nf } });
    });
    totals.push(r);
    r++;
  });
  return { next: r, totals };
}

function grandTotal(ws: XSheet, row: number, labelFrom: number, labelTo: number, cols: number[], totals: number[], s: XStyle, label = 'GRAND TOTAL') {
  ws.set(row, labelFrom, { v: label, s });
  if (labelTo > labelFrom) ws.merge(row, labelFrom, row, labelTo, s);
  for (const c of cols) {
    const v = sum(totals.map((t) => ws.get(t, c)?.v as number));
    ws.set(row, c, { f: totals.map((t) => ref(t, c)).join('+'), v, s: { ...s, numFmt: ws.get(totals[0], c)?.s?.numFmt } });
  }
}

/** Kelompokkan bagian file menjadi Utama / Lead Agent / KPR. */
function bucket(rep: SectionedReport | undefined): { main: Rec[]; lead: Rec[]; kpr: Rec[]; mainTitle: string | null } {
  const out = { main: [] as Rec[], lead: [] as Rec[], kpr: [] as Rec[], mainTitle: null as string | null };
  for (const s of rep?.sections ?? []) {
    const k = sectionKind(s.title);
    out[k].push(...s.rows);
    if (k === 'main' && !out.mainTitle && s.title) out.mainTitle = s.title;
  }
  return out;
}

const blanks = (rows: Rec[], min = 3) => (rows.length ? 1 : min);

function commissionCheck(label: string, rep: SectionedReport | undefined, rows: Rec[], key = 'Commission'): WsCheck | null {
  if (!rep) return null;
  const mine = sum(rows.map((r) => num(r[key])));
  const file = rep.fileTotalCommission;
  return {
    ok: file === null || file === mine,
    text: `${label}: ${rows.length} baris, total komisi Rp${mine.toLocaleString('id-ID')}${
      file !== null ? ` (file: Rp${file.toLocaleString('id-ID')})` : ''
    }`
  };
}

/* ============================================================ 2 WRITTEN */

const DROP_WRITTEN = new Set(['Kantor PA', 'Jenis MOU', 'Status PA', '']);

function written(inp: WsInput, checks: WsCheck[]): XSheet {
  const ws = new XSheet(`WRITTEN ${inp.year}`);
  ws.zoom = 82;
  const rep = inp.written;
  const header = (rep?.sections[0]?.header ?? [
    'Tgl Realisasi', 'Tgl Lapor', 'Tgl Closing', 'No', 'ID Trans', 'Sender', 'Receiver', 'Leader', 'PA', 'Type', 'Prop Address',
    'Transaction', 'Total Value', '%', 'Value', 'Qty %', 'Commission', '%2', 'Principal 1', '%3', 'Principal 2', '%4',
    'Advisor Leader', '%5', 'Ket', 'Settled'
  ]).filter((h) => !DROP_WRITTEN.has(h));
  const widths: Record<string, number> = {
    'Tgl Realisasi': 12.1, 'Tgl Lapor': 10.9, 'Tgl Closing': 13, No: 6, 'ID Trans': 9.1, Sender: 17.7, Receiver: 14, Leader: 14.3,
    PA: 23.3, Type: 9.1, 'Prop Address': 51.3, Transaction: 15.7, 'Total Value': 19.1, '%': 11.3, Value: 16.3, 'Qty %': 12.6,
    Commission: 14.1, '%2': 9.1, 'Principal 1': 18.4, '%3': 4, 'Principal 2': 18.4, '%4': 4, 'Advisor Leader': 19.7, '%5': 9.1,
    Ket: 9.1, Settled: 9.1
  };
  const nf: Record<string, string> = {
    'Total Value': '#,##0', '%': '0%', Value: '#,##0', 'Qty %': '0%', Commission: '#,##0', '%2': '0.00%', '%3': '0.00%', '%4': '0.00%', '%5': '0.00%', 'ID Trans': '0', No: '0'
  };
  const cols: Col[] = header.map((h) => ({
    label: h.replace(/%\d$/, '%'),
    key: h,
    kind: /^Tgl /.test(h) ? 'date' : nf[h] ? 'num' : 'text',
    width: widths[h] ?? 12,
    nf: nf[h],
    wrap: true,
    total: ['%', 'Value', 'Qty %', 'Commission', '%2'].includes(h)
  }));
  cols.forEach((c, i) => ws.width(i + 1, c.width));
  const last = cols.length;
  const hdr = st({ font: 'Arial', size: 9, bold: true, color: INK, border: 'lrtb', h: 'left', v: 'center' });
  ws.set(1, 1, { v: `Nama Kantor : ${officeShort(inp.unit)}`, s: hdr });
  ws.merge(1, 1, 1, last, hdr);
  ws.set(2, 1, { v: `Periode Laporan : ${inp.month} ${inp.year}`, s: { ...hdr, border: 'lt' } });

  const b = bucket(rep);
  const titleS = () => st({ font: 'Arial', size: 11, bold: true, color: INK, border: 'lrt', h: 'center' });
  const labelTo = Math.max(1, cols.findIndex((c) => c.key === '%'));
  const { next, totals } = writeSections(
    ws,
    4,
    cols,
    [
      { title: b.mainTitle ?? 'LISTING/SELLING', rows: b.main, blank: blanks(b.main) },
      { title: 'LEAD AGENT', rows: b.lead, blank: blanks(b.lead) },
      { title: 'KPR', rows: b.kpr, blank: blanks(b.kpr) }
    ],
    {
      headFont: { font: 'Arial', size: 9, color: INK },
      headFill: SKY,
      bodyFont: { font: 'Arial', size: 9, color: INK },
      totalFill: LILAC,
      totalLabelTo: labelTo,
      totalLabel: 'TOTAL',
      sectionTitle: titleS
    }
  );
  const sumCols = cols.map((c, i) => (c.total ? i + 1 : 0)).filter(Boolean);
  grandTotal(ws, next + 1, 1, labelTo, sumCols, totals, { font: 'Arial', size: 11, bold: true, color: INK, fill: PEACH_DARK, border: 'lrtb', h: 'center', v: 'center' }, 'Grand Total');

  const notes = [
    'CARA PENGERJAAN :',
    '1. Copy Closing dari Menu Rincian Transaksi Closing WRITTEN , dengan cara sbb :',
    '- Isi kolom Kantor, dan Filter tanggal sesuai yang dibutuhkan dan Centang semua Tampilkan',
    '2. Paste ke Excell yang sudah di sediakan sesuai Format',
    '3. Hide Kolom yang tidak perlu',
    '4. Closing yang terdapat pada Menu Rincian Transaksi Closing WRITTEN, Wajib di cocokkan kembali dengan Form Closing dan Buku Written Cabang',
    'Mulai dari Nama PA, Nilai Transaksi, GC, QTY dan Leader PA tersebut'
  ];
  notes.forEach((t, i) => ws.set(next + 5 + i, 4, { v: t, s: i === 0 ? { bold: true } : undefined }));

  const c = commissionCheck('Written', rep, [...b.main, ...b.lead, ...b.kpr]);
  if (c) checks.push(c);
  return ws;
}

/* ============================================ 3 & 5 GC (& OMSET) AB BM */

function teamSheet(name: string, title: string, rep: TeamReport | undefined, withOmset: boolean, checks: WsCheck[]): XSheet {
  const ws = new XSheet(name);
  ws.zoom = withOmset ? 70 : 80;
  [3, 5, 56.6, withOmset ? 20.7 : 19, 16.7, withOmset ? 16.3 : 4, withOmset ? 9.1 : 5.3, withOmset ? 4 : 9.1, 9.1].forEach((w, i) =>
    ws.width(i + 1, w)
  );
  const lastCol = withOmset ? 6 : 5;
  const tStyle = st({ size: 14, bold: true, color: 'FF0000', fill: PEACH, border: 'lrtb', h: 'center' });
  ws.height(3, 18.75);
  ws.set(3, 2, { v: title, s: tStyle });
  ws.merge(3, 2, 3, withOmset ? 6 : 4, tStyle);
  const hs = st({ size: 9, bold: true, border: 'lrtb', h: 'center' });
  ['No.', 'NAMA', 'GC Pribadi AL atau PAL', 'GC AB', ...(withOmset ? ['OMSET'] : [])].forEach((t, i) => ws.set(4, 2 + i, { v: t, s: hs }));
  const cs = st({ size: 9, border: 'lrtb' });
  const ms = st({ ...cs, numFmt: NF_ACC0, h: 'center', v: 'center' });
  let r = 5;
  let gcAbAll = 0;
  (rep?.blocks ?? []).forEach((b, bi) => {
    const start = r;
    ws.set(r, 2, { v: bi + 1, s: { ...cs, bold: true, color: 'FF0000', h: 'center' } });
    ws.set(r, 3, { v: b.name, s: { ...cs, font: 'Arial', color: INK } });
    ws.set(r, 4, { v: n0(b.gcPribadi), s: { ...ms, font: 'Arial', color: INK, numFmt: '#,##0' } });
    ws.set(r, 5, { s: ms });
    if (withOmset) ws.set(r, 6, { v: n0(b.omsetPribadi), s: { ...ms, font: 'Arial', color: INK, numFmt: '#,##0' } });
    r++;
    ws.set(r, 3, { v: 'Anak Buah :', s: cs });
    for (let c = 2; c <= lastCol; c++) if (c !== 3) ws.set(r, c, { s: cs });
    r++;
    const firstMember = r;
    b.members.forEach((m, i) => {
      ws.set(r, 2, { v: i + 1, s: { ...cs, h: 'center' } });
      ws.set(r, 3, { v: m.name, s: cs });
      ws.set(r, 4, { s: ms });
      ws.set(r, 5, { v: n0(m.gc), s: ms });
      if (withOmset) ws.set(r, 6, { v: n0(m.omset), s: ms });
      r++;
    });
    const ts = st({ size: 9, bold: true, fill: ROSE, border: 'lrtb', numFmt: NF_ACC0, h: 'center' });
    for (let c = 2; c <= lastCol; c++) ws.set(r, c, { s: ts });
    if (!withOmset) ws.set(r, 3, { v: 'TOTAL', s: { ...ts, h: 'left' } });
    const gcAb = sum(b.members.map((m) => m.gc));
    gcAbAll += gcAb;
    ws.set(r, 4, { f: `SUM(${ref(start, 4)}:${ref(r - 1, 4)})`, v: n0(b.gcPribadi), s: ts });
    ws.set(r, 5, { f: `SUM(${ref(firstMember, 5)}:${ref(Math.max(firstMember, r - 1), 5)})`, v: gcAb, s: ts });
    if (withOmset)
      ws.set(r, 6, { f: `SUM(${ref(start, 6)}:${ref(r - 1, 6)})`, v: round(n0(b.omsetPribadi) + sum(b.members.map((m) => m.omset))), s: ts });
    r += 2;
  });

  // Catatan di kanan.
  const nc = withOmset ? 8 : 7;
  const noteS = st({ bold: true, h: 'left' });
  const noteFill = st({ bold: true, fill: PEACH, h: 'left' });
  ws.set(4, nc, { v: 'NOTE :', s: noteS });
  const notes: [number, string | number, string][] = withOmset
    ? [
        [5, 1, 'OMSET adalah Nilai transaksi x prosentase listing atau selling'],
        [6, '', 'Misalnya : '],
        [7, '', 'Rizqi ada closing dengan Nilai Transaksi 100.000.000, sebagai listing 50% '],
        [8, '', 'Jadi Nilai Omset Rizqi atas closing tersebut adalah :'],
        [9, '', 'Rp 100.000.000 x 50% = 50.000.000,-'],
        [11, 2, 'Omset yang dihitung dari value Listing / Selling Secondary, GC Koor/Selling Secondary, Bonus Batal'],
        [12, '', 'Note : value bonus diatas standart , kpr & lead agent/BLT Lead tidak termasuk dalam hitungan omzet'],
        [19, 3, 'Grosscom yang dihitung adalah GC Listing/Selling Secondary, GC Koor/Selling Primary, Bonus'],
        [21, 4, 'Untuk Double cek bisa dilihat di Program di Menu : '],
        [22, '', 'Total GC Written Team Under AL ']
      ]
    : [
        [5, 1, 'Grosscom yang dihitung adalah GC Listing/Selling Secondary, GC Koor/Selling Primary, Bonus'],
        [7, 2, 'Untuk Double cek bisa dilihat di Program di Menu : '],
        [8, '', 'Total GC Settled Team Under AL ']
      ];
  for (const [row, no, text] of notes) {
    if (no !== '') ws.set(row, nc, { v: no, s: noteS });
    ws.set(row, nc + 1, { v: text, s: no === '' && row !== 6 ? noteS : noteFill });
  }

  if (rep) {
    const file = rep.fileTotalGcAb;
    checks.push({
      ok: file === null || round(file) === round(gcAbAll),
      text: `${name}: ${rep.blocks.length} BM, GC anak buah Rp${gcAbAll.toLocaleString('id-ID')}${
        file !== null ? ` (file: Rp${file.toLocaleString('id-ID')})` : ''
      }`
    });
  }
  return ws;
}

/* ================================== 4 SETTLED · 6 MASTER · 7 BM · 8 CONNECTING */

function transCols(withOffice: boolean, map: Partial<Record<string, Col['key']>> = {}): Col[] {
  const k = (label: string, def: Col['key']) => map[label] ?? def;
  const cols: Col[] = [
    { label: 'Tgl Realisasi', key: k('Tgl Realisasi', 'Tgl Realisasi'), kind: 'date', width: 12.6 },
    { label: 'ID Trans', key: k('ID Trans', 'ID Trans'), kind: 'num', nf: '0', width: 9.1 },
    { label: 'Sender', key: k('Sender', 'Sender'), kind: 'text', width: 14.6 },
    { label: 'Receiver', key: k('Receiver', 'Receiver'), kind: 'text', width: 15.4 },
    { label: 'Leader', key: k('Leader', 'Leader'), kind: 'text', width: 9.1 },
    { label: 'Sales', key: k('Sales', 'PA'), kind: 'text', width: 18.9 },
    { label: 'Type', key: k('Type', 'Type'), kind: 'text', width: 9.1 },
    { label: 'Prop Address', key: k('Prop Address', 'Prop Address'), kind: 'text', width: 50.6 },
    { label: 'Transaction', key: k('Transaction', 'Transaction'), kind: 'text', width: 14.3 },
    { label: 'Total Value', key: k('Total Value', 'Total Value'), kind: 'num', nf: '#,##0', width: 15 },
    { label: '%', key: k('%', '%'), kind: 'num', nf: '0%', width: 9.1, total: true },
    { label: 'Value', key: k('Value', 'Value'), kind: 'num', nf: '#,##0', width: 15, total: true },
    { label: 'Qty %', key: k('Qty %', 'Qty %'), kind: 'num', nf: '0.00%', width: 9.1, total: true },
    { label: 'Commission', key: k('Commission', 'Commission'), kind: 'num', nf: '#,##0', width: 14.3, total: true },
    { label: '%', key: k('%2', '%2'), kind: 'num', nf: '0.00%', width: 9.1, total: true }
  ];
  if (withOffice) cols.push({ label: 'Office Comm', key: k('Office Comm', 'Office Comm'), kind: 'num', nf: '#,##0', width: 12.9, fill: 'FFFF00', total: true });
  cols.push(
    { label: 'Tgl Closing', key: k('Tgl Closing', 'Tgl Closing'), kind: 'date', width: 11 },
    { label: 'Principal 1', key: k('Principal 1', 'Principal 1'), kind: 'text', width: 17.7 },
    { label: 'Principal 2', key: k('Principal 2', 'Principal 2'), kind: 'text', width: 16.1 },
    { label: 'Advisor Leader', key: k('Advisor Leader', 'Advisor Leader'), kind: 'text', width: 16.9 },
    { label: 'Ket', key: k('Ket', 'Ket'), kind: 'text', width: 6 }
  );
  return cols;
}

const TRANS_THEME = (labelTo: number): TableTheme => ({
  headFont: { font: 'Arial', size: 9 },
  headFill: SAND,
  bodyFont: { font: 'Arial', size: 10, color: INK },
  totalFill: SAND,
  totalLabelTo: labelTo,
  totalLabel: 'TOTAL',
  sectionTitle: () => ({ font: 'Arial', size: 11, bold: true, color: INK, border: 'b', h: 'center' })
});

const PRINCIPAL_NOTES = [
  'Note : ',
  '1.  Jika PA Under Principal maka kolom Principal harus diisi sesuai nama (leader)  Principal yang menjabat saat closing',
  '2. jika PA Under AL maka kolom Principal tetap harus diisi sesuai principal yang menjabat saat closing ',
  '& kolom AL diisi sesuai nama AL (leader PA)  saat closing'
];

function transSheet(
  inp: WsInput,
  name: string,
  heading: string,
  cols: Col[],
  sections: { title: string; rows: Rec[] }[],
  notes: boolean,
  zoom = 100
): XSheet {
  const ws = new XSheet(name);
  ws.zoom = zoom;
  cols.forEach((c, i) => ws.width(i + 1, c.width));
  const top = st({ font: 'Arial', size: 11, bold: true, color: INK, h: 'left' });
  ws.set(1, 1, { v: `OFFICE: ${officeShort(inp.unit)}`, s: top });
  ws.set(2, 1, { v: `${inp.month} ${inp.year}`, s: top });
  const theme = TRANS_THEME(cols.findIndex((c) => c.label === 'Total Value') + 1);
  const { next, totals } = writeSections(
    ws,
    3,
    cols,
    sections.map((s, i) => ({ ...s, title: i === 0 ? heading : s.title, blank: blanks(s.rows, 2) })),
    theme
  );
  const cIdx = cols.findIndex((c) => c.label === 'Commission') + 1;
  const oIdx = cols.findIndex((c) => c.label === 'Office Comm') + 1;
  grandTotal(
    ws,
    next + 1,
    cIdx - 2,
    cIdx - 1,
    oIdx ? [cIdx, oIdx] : [cIdx, cIdx + 1],
    totals,
    { bold: true, fill: SAND, border: 'lrtb', h: 'center', v: 'center' }
  );
  if (notes) PRINCIPAL_NOTES.forEach((t, i) => ws.set(next + 5 + i, 1, { v: t, s: { bold: true } }));
  return ws;
}

function settled(inp: WsInput, checks: WsCheck[]): XSheet {
  const b = bucket(inp.settled);
  const c = commissionCheck('Settled', inp.settled, [...b.main, ...b.lead, ...b.kpr]);
  if (c) checks.push(c);
  return transSheet(
    inp,
    'SETTLED',
    'SETTLED',
    transCols(false),
    [
      { title: 'SETTLED', rows: b.main },
      { title: 'LEAD AGENT', rows: b.lead },
      { title: 'KPR', rows: b.kpr }
    ],
    false,
    78
  );
}

const MASTER_MAP = { 'Advisor Leader': 'Business Manager', Ket: 'Keterangan Unlimited' };

function master(inp: WsInput, checks: WsCheck[]): XSheet {
  const b = bucket(inp.master);
  const c = commissionCheck('Master', inp.master, [...b.main, ...b.lead, ...b.kpr]);
  if (c) checks.push(c);
  return transSheet(
    inp,
    'MASTER',
    'MASTER',
    transCols(true, MASTER_MAP),
    [
      { title: 'MASTER', rows: b.main },
      { title: 'LEAD AGENT', rows: b.lead },
      { title: 'KPR', rows: b.kpr }
    ],
    true
  );
}

/** Baris bagian BM di file 7 dilengkapi dari file 6 (Sender, Receiver, Principal, Advisor Leader). */
function enrichFromMaster(rows: Rec[], masterRows: Rec[]): Rec[] {
  const key = (id: string, pa: string, type: string) => `${id}|${pa}|${type}`;
  const pool = new Map<string, Rec[]>();
  for (const m of masterRows) {
    const k = key(m['ID Trans'], m.PA, m.Type);
    if (!pool.has(k)) pool.set(k, []);
    pool.get(k)!.push(m);
  }
  return rows.map((r) => {
    const hit = pool.get(key(r['ID Trans'], r.PA, r.Type))?.shift();
    if (hit) return { ...hit };
    return {
      'Tgl Realisasi': r['Tgl Realisasi'],
      'ID Trans': r['ID Trans'],
      PA: r.PA,
      Type: r.Type,
      'Prop Address': r.Address,
      Transaction: r.Transaction,
      'Total Value': r['Total Value'],
      '%': r['%'],
      Value: r.Value,
      'Qty %': r['Qty %'],
      Commission: r.Comm,
      '%2': r['%2'],
      'Office Comm': r['Office Comm'],
      'Tgl Closing': r['Tgl Closing'],
      'Business Manager': r.Jabatan === 'Business Manager' ? r.Leader : ''
    };
  });
}

function bmSheets(inp: WsInput, checks: WsCheck[]): XSheet[] {
  const masterRows = (inp.master?.sections ?? []).flatMap((s) => s.rows);
  const bmSections = (inp.leader?.sections ?? []).filter((s) => bmNameOf(s.title));
  const list: Section[] = bmSections.length ? bmSections : inp.leader ? [] : [];
  return list.map((sec) => {
    const bm = bmNameOf(sec.title)!;
    const rows = enrichFromMaster(sec.rows, masterRows);
    const mine = sum(sec.rows.map((r) => num(r.Comm)));
    checks.push({
      ok: sec.fileSubtotal === null || sec.fileSubtotal === mine,
      text: `Laporan BM ${bm}: ${rows.length} baris, total komisi Rp${mine.toLocaleString('id-ID')}${
        sec.fileSubtotal !== null ? ` (file: Rp${sec.fileSubtotal.toLocaleString('id-ID')})` : ''
      }`
    });
    const first = bm.replace(/\s*\(.*\)\s*$/, '').trim();
    return transSheet(
      inp,
      `LAPORAN BM ${first}`,
      'BUSINESS MANAGER',
      transCols(true, MASTER_MAP),
      [
        { title: 'BUSINESS MANAGER', rows },
        { title: 'LAPORAN BM', rows: [] },
        { title: 'LEAD AGENT', rows: [] },
        { title: 'KPR', rows: [] }
      ],
      true
    );
  });
}

function connecting(inp: WsInput, checks: WsCheck[]): XSheet {
  const b = bucket(inp.connecting);
  const c = commissionCheck('Connecting', inp.connecting, [...b.main, ...b.lead, ...b.kpr]);
  if (c) checks.push(c);
  return transSheet(
    inp,
    'LAPORAN CONNECTING',
    'LAPORAN CONNECTING',
    transCols(true, { Receiver: 'Receiver 1', Leader: () => '', 'Advisor Leader': 'Business Manager', Ket: () => '' }),
    [
      { title: 'LAPORAN CONNECTING', rows: b.main },
      { title: 'LEAD AGENT', rows: b.lead },
      { title: 'KPR', rows: b.kpr }
    ],
    true
  );
}

/* ================================================================ semua */

export function wsFileName(unit: string, month: string, year: number): string {
  const title = (t: string) => t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return `Laporan Unit ${title(unit)} ${title(month)} ${year}.xlsx`.replace(/[\\/:*?"<>|]/g, ' ');
}

export function buildWs(inp: WsInput): WsResult {
  const checks: WsCheck[] = [];
  const sheets: XSheet[] = [
    grossComm(inp, checks),
    written(inp, checks),
    teamSheet('GC & OMSET WRITTEN AB BM', 'GC DAN OMSET WRITTEN AB BM', inp.teamWritten, true, checks),
    settled(inp, checks),
    teamSheet('GC SETTLED AB BM', 'GC DAN OMSET SETTLED AB BM', inp.teamSettled, false, checks),
    master(inp, checks),
    ...bmSheets(inp, checks),
    connecting(inp, checks)
  ];
  return { sheets, checks, fileName: wsFileName(inp.unit, inp.month, inp.year) };
}
