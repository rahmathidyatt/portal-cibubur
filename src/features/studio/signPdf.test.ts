import assert from 'node:assert/strict';
import test from 'node:test';
import { clampRect, signedName, toPdfPlacement } from './signPdf';

const box = { x: 0, y: 0, width: 600, height: 800 };
const r = { x: 0.1, y: 0.2, w: 0.3, h: 0.1 };

test('posisi tanda tangan ke koordinat PDF (tanpa rotasi)', () => {
  const p = toPdfPlacement(r, box, 0);
  assert.deepEqual(
    { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.width), h: Math.round(p.height), rot: p.rotate },
    { x: 60, y: 560, w: 180, h: 80, rot: 0 }
  );
});

test('posisi tanda tangan memperhitungkan /Rotate dan CropBox', () => {
  // Halaman diputar 90°: tampil 800×600. Sudut kiri bawah tanda tangan tampil (0.1, 0.3).
  const p = toPdfPlacement(r, box, 90);
  assert.equal(Math.round(p.x), 180); // v * lebar
  assert.equal(Math.round(p.y), 80); // u * tinggi
  assert.equal(Math.round(p.width), 240); // w * tinggi PDF
  assert.equal(Math.round(p.height), 60);
  assert.equal(p.rotate, 90);
  const p180 = toPdfPlacement(r, { x: 10, y: 20, width: 600, height: 800 }, 180);
  assert.equal(Math.round(p180.x), 10 + 540);
  assert.equal(Math.round(p180.y), 20 + 240);
  assert.equal(toPdfPlacement(r, box, -90).rotate, 270);
});

test('tanda tangan tidak keluar halaman & nama file hasil', () => {
  assert.deepEqual(clampRect({ x: 0.9, y: -0.1, w: 0.3, h: 0.1 }), { x: 0.7, y: 0, w: 0.3, h: 0.1 });
  assert.equal(signedName('Kontrak Sewa.PDF'), 'Kontrak Sewa-ttd.pdf');
  assert.equal(signedName('.pdf'), 'dokumen-ttd.pdf');
});
