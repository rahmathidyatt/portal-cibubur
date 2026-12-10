import JSZip from 'jszip';

/**
 * Penulis .xlsx dengan gaya sel lengkap (huruf, warna isi, garis, format angka, perataan),
 * rumus (dengan nilai tersimpan), gabung sel, lebar kolom, tinggi baris, dan zoom.
 * Dipakai laporan Finance yang harus menyerupai format Excel kantor.
 */

export interface XStyle {
  font?: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  /** Warna isi "RRGGBB". */
  fill?: string;
  /** Sisi garis tipis: kombinasi huruf l r t b, mis. "lrtb". */
  border?: string;
  numFmt?: string;
  h?: 'left' | 'center' | 'right';
  v?: 'top' | 'center' | 'bottom';
  wrap?: boolean;
}

export interface XCell {
  /** Teks atau angka. Untuk tanggal isi `date`. Untuk rumus isi `f` (v = nilai tersimpan). */
  v?: string | number | null;
  /** Tanggal "YYYY-MM-DD". */
  date?: string;
  /** Rumus tanpa "=" di depan, mis. "SUM(D6:D10)". */
  f?: string;
  s?: XStyle;
}

export class XSheet {
  readonly cells = new Map<string, XCell>();
  readonly merges: string[] = [];
  readonly colWidths = new Map<number, number>();
  readonly rowHeights = new Map<number, number>();
  zoom = 100;
  constructor(public name: string) {}

  /** Tulis sel (baris & kolom mulai 1). */
  set(row: number, col: number, cell: XCell): void {
    this.cells.set(`${row},${col}`, cell);
  }

  get(row: number, col: number): XCell | undefined {
    return this.cells.get(`${row},${col}`);
  }

  /** Gabung sel; gaya `s` ikut dipasang ke semua sel dalam rentang supaya garisnya utuh. */
  merge(r1: number, c1: number, r2: number, c2: number, s?: XStyle): void {
    this.merges.push(`${colLetter(c1)}${r1}:${colLetter(c2)}${r2}`);
    if (!s) return;
    for (let r = r1; r <= r2; r++)
      for (let c = c1; c <= c2; c++) if (!this.cells.has(`${r},${c}`)) this.set(r, c, { s });
  }

  width(col: number, w: number): void {
    this.colWidths.set(col, w);
  }

  height(row: number, h: number): void {
    this.rowHeights.set(row, h);
  }
}

export function colLetter(col: number): string {
  let n = col;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export const ref = (row: number, col: number) => `${colLetter(col)}${row}`;

/** "YYYY-MM-DD" → nomor seri tanggal Excel. */
export function excelSerial(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

const esc = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Hanya karakter yang sah di XML 1.0. */
const XML_BAD = new RegExp('[^\\t\\n\\r\\x20-\\uD7FF\\uE000-\\uFFFD]', 'g');
const xmlSafe = (t: string) => t.replace(XML_BAD, '');

class Registry {
  fonts: string[] = ['<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>'];
  fills: string[] = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  borders: string[] = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
  numFmts: string[] = [];
  xfs: string[] = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  private xfIndex = new Map<string, number>([['{}', 0]]);

  private idx(list: string[], item: string): number {
    const i = list.indexOf(item);
    if (i >= 0) return i;
    list.push(item);
    return list.length - 1;
  }

  style(s: XStyle | undefined): number {
    if (!s) return 0;
    const key = JSON.stringify(s);
    const hit = this.xfIndex.get(key);
    if (hit !== undefined) return hit;
    const font = this.idx(
      this.fonts,
      `<font>${s.bold ? '<b/>' : ''}${s.italic ? '<i/>' : ''}<sz val="${s.size ?? 11}"/>${
        s.color ? `<color rgb="FF${s.color}"/>` : ''
      }<name val="${esc(s.font ?? 'Calibri')}"/></font>`
    );
    const fill = s.fill
      ? this.idx(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill}"/><bgColor indexed="64"/></patternFill></fill>`)
      : 0;
    const b = s.border ?? '';
    const side = (name: string, on: boolean) => (on ? `<${name} style="thin"><color auto="1"/></${name}>` : `<${name}/>`);
    const border = b
      ? this.idx(
          this.borders,
          `<border>${side('left', b.includes('l'))}${side('right', b.includes('r'))}${side('top', b.includes('t'))}${side(
            'bottom',
            b.includes('b')
          )}<diagonal/></border>`
        )
      : 0;
    let numFmtId = 0;
    if (s.numFmt) {
      const builtin: Record<string, number> = { '0': 1, '0.00': 2, '#,##0': 3, '#,##0.00': 4, '0%': 9, '0.00%': 10 };
      numFmtId = builtin[s.numFmt] ?? 164 + this.idx(this.numFmts, s.numFmt);
    }
    const align =
      s.h || s.v || s.wrap
        ? `<alignment${s.h ? ` horizontal="${s.h}"` : ''}${s.v ? ` vertical="${s.v}"` : ''}${s.wrap ? ' wrapText="1"' : ''}/>`
        : '';
    const xf = `<xf numFmtId="${numFmtId}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${
      numFmtId ? ' applyNumberFormat="1"' : ''
    } applyFont="1"${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${align ? ' applyAlignment="1">' + align + '</xf>' : '/>'}`;
    this.xfs.push(xf);
    this.xfIndex.set(key, this.xfs.length - 1);
    return this.xfs.length - 1;
  }

  xml(): string {
    const nf = this.numFmts.length
      ? `<numFmts count="${this.numFmts.length}">${this.numFmts
          .map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`)
          .join('')}</numFmts>`
      : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${nf}<fonts count="${
      this.fonts.length
    }">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${
      this.borders.length
    }">${this.borders.join(
      ''
    )}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${
      this.xfs.length
    }">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

function sheetXml(sheet: XSheet, reg: Registry): string {
  const byRow = new Map<number, [number, XCell][]>();
  for (const [key, cell] of sheet.cells) {
    const [r, c] = key.split(',').map(Number);
    if (!byRow.has(r)) byRow.set(r, []);
    byRow.get(r)!.push([c, cell]);
  }
  for (const r of sheet.rowHeights.keys()) if (!byRow.has(r)) byRow.set(r, []);
  const rows = [...byRow.keys()]
    .sort((a, b) => a - b)
    .map((r) => {
      const cells = byRow
        .get(r)!
        .sort((a, b) => a[0] - b[0])
        .map(([c, cell]) => {
          const at = ref(r, c);
          const sId = reg.style(cell.s);
          const s = sId ? ` s="${sId}"` : '';
          if (cell.f) {
            const cached =
              typeof cell.v === 'number' ? `<v>${cell.v}</v>` : typeof cell.v === 'string' ? `<v>${esc(xmlSafe(cell.v))}</v>` : '';
            const t = typeof cell.v === 'string' ? ' t="str"' : '';
            return `<c r="${at}"${s}${t}><f>${esc(cell.f)}</f>${cached}</c>`;
          }
          if (cell.date) return `<c r="${at}"${s}><v>${excelSerial(cell.date)}</v></c>`;
          if (typeof cell.v === 'number' && Number.isFinite(cell.v)) return `<c r="${at}"${s}><v>${cell.v}</v></c>`;
          if (typeof cell.v === 'string' && cell.v !== '')
            return `<c r="${at}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(xmlSafe(cell.v))}</t></is></c>`;
          return `<c r="${at}"${s}/>`;
        })
        .join('');
      const h = sheet.rowHeights.get(r);
      return `<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cells}</row>`;
    })
    .join('');
  const cols = [...sheet.colWidths.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([c, w]) => `<col min="${c}" max="${c}" width="${w}" customWidth="1"/>`)
    .join('');
  const merges = sheet.merges.length
    ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
    : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"${
    sheet.zoom !== 100 ? ` zoomScale="${sheet.zoom}" zoomScaleNormal="${sheet.zoom}"` : ''
  }/></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${rows}</sheetData>${merges}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

/** Nama sheet yang sah & unik (maks. 31 karakter). */
export function safeSheetNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((n, i) => {
    const base = n.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || `Sheet${i + 1}`;
    let name = base;
    for (let k = 2; used.has(name.toUpperCase()); k++) name = `${base.slice(0, 28)} ${k}`;
    used.add(name.toUpperCase());
    return name;
  });
}

export async function writeXlsx(sheets: XSheet[]): Promise<Uint8Array> {
  const reg = new Registry();
  const names = safeSheetNames(sheets.map((s) => s.name));
  const bodies = sheets.map((s) => sheetXml(s, reg));
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('')}</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${names
      .map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  );
  zip.file('xl/styles.xml', reg.xml());
  bodies.forEach((b, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, b));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
