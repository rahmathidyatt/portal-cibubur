import assert from 'node:assert/strict';
import test from 'node:test';
import { unitName, unitTitle } from './unitReport';

test('nama report per unit', () => {
  assert.equal(unitName('Brighton Max Cibubur'), 'Max');
  assert.equal(unitName('Brighton One Cibubur'), 'One');
  assert.equal(unitTitle('Brighton Max Cibubur', new Date(2026, 11, 4)), 'Report Banner Max HUB Cibubur per 04 Desember 2026');
});
