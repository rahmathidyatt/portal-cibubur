import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE_CHIN, GUIDE_TOP, maskBounds, outputName, placeByBody, placeByHead, rescalePlacement, zoomAround } from './placement';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);

test('placeByHead menaruh puncak kepala & dagu tepat di garis, wajah di tengah', () => {
  const size = 1000;
  const p = placeByHead(200, 900, 600, size);
  near(200 * p.scale + p.y, GUIDE_TOP * size);
  near(900 * p.scale + p.y, GUIDE_CHIN * size);
  near(600 * p.scale + p.x, size / 2);
});

test('placeByBody: puncak di garis atas, lebar 85%', () => {
  const p = placeByBody(100, 50, 450, 1000);
  near(100 * p.scale + p.y, 120);
  near((450 - 50) * p.scale, 850);
  near(250 * p.scale + p.x, 500);
});

test('rescalePlacement & zoomAround menjaga titik', () => {
  const p = { scale: 0.5, x: 10, y: 20 };
  const r = rescalePlacement(p, 500, 3375);
  near(r.scale, 0.5 * 6.75);
  near(r.x, 67.5);
  const z = zoomAround(p, 2, 100, 100);
  // titik foto yang ada di kanvas (100,100) tetap di (100,100)
  const fx = (100 - p.x) / p.scale;
  near(fx * z.scale + z.x, 100);
});

test('maskBounds mencari puncak & sisi', () => {
  const w = 5, h = 4;
  const a = new Uint8Array(w * h);
  a[1 * w + 2] = 255; // puncak di baris 1
  a[3 * w + 0] = 200;
  a[3 * w + 4] = 200;
  assert.deepEqual(maskBounds(a, w, h), { top: 1, left: 0, right: 4, bottom: 3 });
  assert.deepEqual(maskBounds(a, w, h, 128, 3, 4)?.top, 3);
  assert.equal(maskBounds(new Uint8Array(4), 2, 2), null);
});

test('outputName', () => {
  assert.equal(outputName('Pak Ade.jpg'), 'Pak Ade-PA.png');
  assert.equal(outputName('.png'), 'foto-PA.png');
});

test('foto yang latarnya sudah transparan tidak dihapus ulang', async () => {
  const { existingAlphaMask } = await import('./placement');
  const w = 10;
  const h = 10;
  const px = (fn: (x: number, y: number) => number) => {
    const a = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[(y * w + x) * 4 + 3] = fn(x, y);
    return a;
  };
  // Orang di tengah, tepi transparan → alpha dipakai apa adanya (termasuk tepi halus).
  const cut = existingAlphaMask(px((x, y) => (x > 2 && x < 7 && y > 2 ? (x === 3 ? 120 : 255) : 0)), w, h);
  assert.ok(cut);
  assert.equal(cut![5 * w + 3], 120);
  assert.equal(cut![0], 0);
  // Foto biasa (tidak transparan) → null, latar dihapus AI seperti biasa.
  assert.equal(existingAlphaMask(px(() => 255), w, h), null);
});
