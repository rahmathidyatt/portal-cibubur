import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stikerFileName, stikerName, stikerPhone } from './stikerDesign';

test('data stiker dari profil agen', () => {
  assert.equal(stikerName('Sinta Florence (IZOU)'), 'SINTA FLORENCE');
  assert.equal(stikerPhone('089782162 67'), '0897 8216 267');
  assert.equal(stikerPhone('+62 897-8216-267'), '0897 8216 267');
  assert.equal(stikerPhone('081299754620'), '0812 9975 4620');
  assert.equal(stikerFileName('SINTA FLORENCE'), 'stiker_SINTA_FLORENCE.png');
});
