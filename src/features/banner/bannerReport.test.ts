import assert from 'node:assert/strict';
import test from 'node:test';
import { agentName, buildReport, dateFromName, longDate, paginate, reportFileName, reportRows, type BannerItem } from './bannerReport';

const item = (no: number, kantor: string, program = '1', fisik = ''): BannerItem => ({ no, nama: `A${no}`, kantor, alat: 'Banner', jenis: 'Jual - 1x1', stokProgram: program, stokFisik: fisik });

test('nama agen tanpa kantor & tanggal dari nama file', () => {
  assert.equal(agentName('JULI (RKYA) - Brighton One Cibubur, Jawa Barat (ONECB)'), 'JULI (RKYA)');
  assert.equal(agentName('VERA MARSELLA (GFQG) - Brighton Champion Cibubur, Jawa Barat (CHCB)'), 'VERA MARSELLA (GFQG)');
  const d = dateFromName('request-bannerplank-20261203081113');
  assert.equal(longDate(d), '3 Desember 2026');
  assert.equal(reportFileName(d), 'Cek_Stok_Banner_Plank_3_Des_2026.pdf');
});

test('baris dikelompokkan per kantor & dibagi 37 lalu 40 baris per halaman', () => {
  const items = [item(1, 'A', '2'), item(2, 'A', '1', '1'), item(3, 'B', '3')];
  const r = buildReport(items, 'request-bannerplank-20261203081113.xls');
  assert.equal(r.totalProgram, 6);
  assert.equal(r.source, 'request-bannerplank-20261203081113');
  assert.deepEqual(
    reportRows(items).map((x) => (x.kind === 'group' ? `#${x.kantor}` : x.item.no)),
    ['#A', 1, 2, '#B', 3]
  );
  const pages = paginate(Array.from({ length: 180 }, (_, i) => i));
  assert.deepEqual(pages.map((p) => p.length), [37, 40, 40, 40, 23]);
});
