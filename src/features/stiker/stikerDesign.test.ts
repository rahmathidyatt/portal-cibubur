import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stikerFileName, stikerName, stikerPhone } from './stikerDesign';

test('data stiker dari profil agen', () => {
  assert.equal(stikerName('Brigita Anastasia (BRIG)'), 'BRIGITA ANASTASIA');
  assert.equal(stikerPhone('081234567 890'), '0812 3456 7890');
  assert.equal(stikerPhone('+62 812-3456-7890'), '0812 3456 7890');
  assert.equal(stikerPhone('081299754620'), '0812 9975 4620');
  assert.equal(stikerFileName('BRIGITA ANASTASIA'), 'stiker_BRIGITA_ANASTASIA.png');
});
