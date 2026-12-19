import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHtmlRows } from './htmlTable';
import { bmNameOf, isoDate, num, parsePerPa, parseSectioned, parseTeam, periodOf, slotFromFileName, unitOf } from './wsParse';
import { buildWs, wsFileName } from './wsBuild';
import { excelSerial, writeXlsx } from './xlsxStyled';

// Data contoh fiktif (bukan data kantor) dengan bentuk yang sama seperti ekspor sistem.
const th = (cells: string[]) => `<tr>${cells.map((c) => `<th>${c}</th>`).join('')}</tr>`;
const td = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const banner = (t: string, span = 30) => `<tr><th colspan="${span}">${t}</th></tr>`;

const WRITTEN_HEAD = ['Tgl Realisasi', 'Tgl Lapor', 'Tgl Closing', 'No', 'ID Trans', 'Sender', 'Receiver', 'Leader', 'PA', 'Kantor PA', 'Type', 'Prop Address', 'Transaction', 'Jenis MOU', 'Total Value', '%', 'Value', 'Qty %', 'Commission', '%', 'Principal 1', '%', 'Principal 2', '%', 'Advisor Leader', '%', 'Ket', 'Settled', 'Status PA', ''];
const wrow = (no: string, id: string, pa: string, type: string, comm: string) =>
  td(['03 Aug 2026', '01 Aug 2026', '01 Aug 2026', no, id, '', '', '', pa, 'Brighton Contoh', type, 'JL CONTOH 1', 'JUAL Secondary', 'KJB', '100,000,000', '100%', '50,000,000', '50.00%', comm, '2.50%', 'PRINSIPAL (PRN)', '', '', '', 'BM SATU (BMS1)', '', '', '', 'Aktif', '']);

const WRITTEN = `<table>${banner('OFFICE ID: 1')}${banner('OFFICE: Brighton Contoh Raya, Bekasi - (CTH)')}${banner('LISTING/SELLING')}${th(WRITTEN_HEAD)}
${wrow('1', '500', 'ANI (AAAA)', 'LISTING', '1,250,000')}${wrow('2', '500', 'BUDI (BBBB)', 'SELLING', '1,250,000')}
<tr><td colspan="15"></td><td>200.00 %</td><td>100,000,000</td><td>100.00%</td><td>2,500,000</td><td>5.00%</td></tr>
${banner('KPR')}${th(WRITTEN_HEAD)}${wrow('1', '77', 'BUDI (BBBB)', 'KPR', '400,000')}
<tr><td colspan="15">Grand Total</td><td>300.00 %</td><td>150,000,000</td><td>150.00%</td><td>2,900,000</td><td>7.50%</td></tr></table>`;

test('nilai, tanggal, unit & nomor file', () => {
  assert.equal(num('1,050,000,000'), 1050000000);
  assert.equal(num('50.00%'), 0.5);
  assert.equal(num('1,300.00 %'), 13);
  assert.equal(num(''), null);
  assert.equal(isoDate('06 Aug 2026'), '2026-08-06');
  assert.equal(isoDate('x'), null);
  assert.equal(unitOf('Brighton Gading Harapan Indah, Bekasi - (GDHI)'), 'GADING');
  assert.equal(slotFromFileName('3._Total_GC_Written.xls'), 3);
  assert.equal(slotFromFileName('c75b5a9f-8._Perhitungan.xls'), 8);
  assert.equal(slotFromFileName('laporan.xls'), null);
  assert.deepEqual(periodOf(['2026-08-01', '2026-08-20', '2026-07-30']), { month: 'AGUSTUS', year: 2026 });
  assert.equal(bmNameOf('BUSINESS MANAGER ALBERT (STGS) GDHI'), 'ALBERT (STGS)');
  assert.equal(bmNameOf('INTERMEDIATE PRINCIPAL TEDDY (TDY) BRKG'), null);
  assert.equal(excelSerial('2026-08-06'), 46240);
  assert.equal(wsFileName('GADING', 'NOVEMBER', 2026), 'Laporan Unit Gading November 2026.xlsx');
});

test('colspan dibentangkan supaya kolom tetap sejajar', () => {
  const rows = parseHtmlRows('<table><tr><td colspan="3">A</td><td>&amp;B&nbsp;</td></tr></table>');
  assert.deepEqual(rows, [['A', '', '', '&B']]);
});

test('report bersection: bagian, baris, subtotal & grand total', () => {
  const r = parseSectioned(WRITTEN);
  assert.equal(r.office, 'Brighton Contoh Raya, Bekasi - (CTH)');
  assert.deepEqual(r.sections.map((s) => [s.title, s.rows.length]), [['LISTING/SELLING', 2], ['KPR', 1]]);
  assert.equal(r.sections[0].rows[0]['%2'], '2.50%');
  assert.equal(r.sections[0].fileSubtotal, 2500000);
  assert.equal(r.fileTotalCommission, 2900000);
});

test('baris tanpa Tgl Realisasi (belum direalisasi) tetap terbaca', () => {
  const noReal = wrow('3', '501', 'CICI (CCCC)', 'SELLING', '1,175,000').replace('<td>03 Aug 2026</td>', '<td></td>');
  const html = `<table>${banner('OFFICE: Brighton Contoh Raya, Bekasi - (CTH)')}${banner('LISTING/SELLING')}${th(WRITTEN_HEAD)}${noReal}
<tr><td colspan="15">Grand Total</td><td>100.00 %</td><td>50,000,000</td><td>50.00%</td><td>1,175,000</td><td>2.50%</td></tr></table>`;
  const r = parseSectioned(html);
  assert.equal(r.sections[0].rows.length, 1);
  assert.equal(r.sections[0].rows[0].PA, 'CICI (CCCC)');
  assert.equal(r.fileTotalCommission, 1175000);
});

test('rincian per PA & tim BM', () => {
  const per = parsePerPa(`<table>${th(['No', 'Nama', 'Kantor', 'Properti', 'Tipe', 'Komisi (Rp.)', 'Komisi (%)', 'KOOR (Rp.)', 'KOOR (%)'])}
    ${td(['1', 'ANI (AAAA)', 'Brighton Contoh', 'JL A', 'SELLING', '1000', '50', '0', '0'])}
    ${td(['', '', '', 'JL B', 'KOORDINATOR', '0', '0', '300', '15'])}
    ${td(['', 'TOTAL', '', '', '', '1000', '50', '300', '15'])}
    ${td(['', 'TOTAL ALL', '', '', '', '1000', '50', '300', '15'])}</table>`);
  assert.equal(per.agents.length, 1);
  assert.equal(per.agents[0].closings.length, 2);
  assert.equal(per.fileTotalKoor, 300);
  const team = parseTeam(`<table>${th(['NO', 'Nama PA', 'Jabatan', 'Cabang', 'GC Pribadi', 'GC AB', 'Total GC AB', 'Omset Pribadi', 'Omset AB', 'Omset Total', 'Jumlah Tim'])}
    ${td(['1', 'BM SATU (BMS1)', 'Business Manager', 'Brighton Contoh', '0', '', '', '0', '', '', '2'])}
    ${td(['', 'ANI (AAAA)', '', '', '', '1,000', '', '', '50,000', '', ''])}
    ${td(['', 'BUDI (BBBB)', '', '', '', '2,000', '', '', '70,000', '', ''])}
    ${td(['', '', '', 'Total Anak Buah', '', '3,000', '3,000', '', '120,000', '120,000', ''])}
    ${td(['TOTAL', 'TOTAL', 'TOTAL', 'TOTAL', '0', '3,000', '3,000', '0', '120,000', '120,000', '2'])}</table>`);
  assert.equal(team.blocks.length, 1);
  assert.deepEqual(team.blocks[0].members.map((m) => m.gc), [1000, 2000]);
  assert.equal(team.fileTotalGcAb, 3000);
});

test('laporan WS: sheet lengkap, cek total cocok, file xlsx terbentuk', async () => {
  const written = parseSectioned(WRITTEN);
  const res = buildWs({ unit: 'CONTOH', month: 'AGUSTUS', year: 2026, bestMe: 'auto', written, settled: written, master: written, connecting: written });
  assert.deepEqual(
    res.sheets.map((s) => s.name),
    ['Gross Comm', 'WRITTEN 2026', 'GC & OMSET WRITTEN AB BM', 'SETTLED', 'GC SETTLED AB BM', 'MASTER', 'LAPORAN CONNECTING']
  );
  assert.ok(res.checks.length >= 4 && res.checks.every((c) => c.ok), JSON.stringify(res.checks));
  const bytes = await writeXlsx(res.sheets);
  assert.ok(bytes.length > 2000);
});
