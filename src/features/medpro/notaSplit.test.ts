import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryOf, checkNota, cleanLabel, itemFileName, normalizeScan, notaNumber, sizeCm, uniqueNames } from './notaSplit';

test('ukuran meter → cm', () => {
  assert.equal(sizeCm('0,8 x 0,5 m'), '80X50');
  assert.equal(sizeCm('2 x 1'), '200X100');
  assert.equal(sizeCm('0,6 x 0,4 m'), '60X40');
  assert.equal(sizeCm(''), '');
  // layout baru: satuan cm dipakai apa adanya, termasuk angka kecil
  assert.equal(sizeCm('200 x 100 cm'), '200X100');
  assert.equal(sizeCm('50 x 50 cm'), '50X50');
  assert.equal(sizeCm('10 x 10 cm'), '10X10');
  assert.equal(sizeCm('0.005 x 0.85 m'), '1X85');
});

test('nama file & kategori', () => {
  assert.equal(itemFileName({ label: 'Monika Jual', product: 'BANNER', size: '0,8 x 0,5 m', qty: 1, category: 'banner' }), 'MONIKA JUAL 80X50 1PCS');
  assert.equal(itemFileName({ label: 'Andi', product: 'KARTU NAMA', size: '', qty: 2, category: 'branding' }), 'ANDI KARTU NAMA 2PCS');
  assert.equal(categoryOf('STIKER BANNER'), 'banner');
  assert.equal(categoryOf('ID CARD'), 'branding');
  assert.equal(categoryOf('X-BANNER'), 'banner');
  assert.deepEqual(uniqueNames(['A', 'A', 'B']), ['A', 'A (2)', 'B']);
  assert.equal(notaNumber('022642/ASP/FP/XI/2026'), '022642');
});

test('cek nota 022642', () => {
  const scan = normalizeScan({
    invoice: '022642/ASP/FP/XI/2026',
    date: '2026-11-13',
    total_qty: 6,
    grand_total: '104.000',
    items: [
      { description: 'BANNER MONIKA JUAL', product: 'BANNER', price: 16000, qty: 1, total: 16000 },
      { description: 'BANNER HENDRA & NING JUAL SEWA', product: 'BANNER', price: 32000, qty: 1, total: 32000 },
      { description: 'BANNER LASTRI-ZEIN JUAL', product: 'BANNER', price: 16000, qty: 1, total: 16000 },
      { description: 'BANNER DHANY JUA', product: 'BANNER', price: 8000, qty: 1, total: 8000 },
      { description: 'BANNER IRMA JUAL', product: 'BANNER', price: 16000, qty: 2, total: 32000 }
    ]
  });
  const c = checkNota(scan);
  assert.equal(c.ok, true);
  assert.equal(c.banner, 104000);
  assert.equal(c.branding, 0);
  const bad = checkNota({ ...scan, items: scan.items.map((it, i) => (i === 4 ? { ...it, total: 16000 } : it)) });
  assert.deepEqual(bad.badLines, [4]);
  assert.equal(bad.totalOk, false);
});

test('layout baru (Deskripsi, qty "lbr", Subtotal/Jumlah tanpa total qty)', () => {
  const scan = normalizeScan({
    invoice: '04458/ASP/FP/XII/2026',
    date: '2026-12-22',
    total_qty: null,
    grand_total: 'Rp280.000',
    items: [
      { description: 'BRT Cibubur Produk BANNER BRIGITA_JUAL ukuran 200 x 100 cm', product: 'BANNER', label: 'BRIGITA_JUAL', size: '200 x 100 cm', price: 'Rp32.000', qty: '2 lbr', total: 'Rp64.000' },
      { description: 'BRT Cibubur Produk BANNER BRIGITA_ANA_JUAL ukuran 100 x 100 cm', product: 'BANNER', label: 'BRIGITA_ANA_JUAL', size: '100 x 100 cm', price: 'Rp16.000', qty: '4 lbr', total: 'Rp64.000' },
      { description: 'BRT Cibubur Produk BANNER BRIGITA_JUAL ukuran 50 x 50 cm', product: 'BANNER', label: 'BRIGITA_JUAL', size: '50 x 50 cm', price: 'Rp8.000', qty: '1 lbr', total: 'Rp8.000' }
    ]
  });
  assert.equal(scan.totalQty, null);
  assert.equal(scan.items[1].label, 'BRIGITA ANA JUAL');
  assert.equal(scan.items[0].qty, 2);
  const c = checkNota({ ...scan, grandTotal: 136000 });
  assert.equal(c.qtyOk, true);
  assert.equal(c.ok, true);
  assert.equal(itemFileName(scan.items[0]), 'BRIGITA JUAL 200X100 2PCS');
  assert.equal(notaNumber(scan.invoice), '04458');
  assert.equal(cleanLabel('A__B  C'), 'A B C');
});

test('layout lama tetap: total qty dicek, angka berkoma', () => {
  const scan = normalizeScan({
    invoice: '023179/ASP/FP/XII/2026',
    date: '2026-12-18',
    total_qty: '2',
    grand_total: '50,000',
    items: [
      { description: 'BRT Cibubur Produk KARTU NAMA BRIGITA ukuran 0.005 x 0.85 m', product: 'KARTU NAMA', label: 'BRIGITA', price: '25,000', qty: 1, total: '25,000' },
      { description: 'BRT Cibubur Produk KARTU NAMA ANA ukuran 0.005 x 0.85 m', product: 'KARTU NAMA', label: 'ANA', price: '25,000', qty: 1, total: '25,000' }
    ]
  });
  const c = checkNota(scan);
  assert.equal(c.ok, true);
  assert.equal(c.branding, 50000);
  assert.equal(checkNota({ ...scan, totalQty: 3 }).qtyOk, false);
});
