import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE_MM, ratioMismatch, stickerSlots, stikerPdfName } from './stikerLayout';

test('41 stiker: 36 mendatar + 5 diputar, semua di dalam kertas F4 & tidak bertumpuk', () => {
  const s = stickerSlots();
  assert.equal(s.length, 41);
  assert.equal(s.filter((x) => x.rotated).length, 5);
  for (const a of s) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.width <= PAGE_MM.width && a.y + a.height <= PAGE_MM.height);
  }
  for (let i = 0; i < s.length; i++)
    for (let j = i + 1; j < s.length; j++) {
      const a = s[i], b = s[j];
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      assert.ok(!overlap, `${i} & ${j} bertumpuk`);
    }
});

test('posisi sesuai contoh PDF', () => {
  const s = stickerSlots();
  assert.deepEqual(s[0], { x: 0, y: 0, width: 55, height: 25, rotated: false });
  assert.deepEqual(s[35], { x: 112, y: 286, width: 55, height: 25, rotated: false });
  assert.deepEqual(s[40], { x: 168, y: 224, width: 25, height: 55, rotated: true });
});

test('ratioMismatch & nama file', () => {
  assert.equal(ratioMismatch(2576, 1176), false);
  assert.equal(ratioMismatch(1000, 1000), true);
  assert.equal(stikerPdfName('alatbranding-BRIGITA.jpg'), 'Stiker-alatbranding-BRIGITA.pdf');
});
