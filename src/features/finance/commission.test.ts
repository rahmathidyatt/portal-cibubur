import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcCommission, DEFAULT_SPLIT, parseIdNumber } from './commission';

test('komisi 2,5% dari 1 M dibagi 1 PL & 2 PL', () => {
  const one = calcCommission({ price: 1_000_000_000, commissionPct: 2.5, plCount: 1, ...DEFAULT_SPLIT[1] });
  assert.deepEqual([one.commission, one.perPl, one.plTotal, one.selling, one.sharePct], [25_000_000, 5_000_000, 5_000_000, 20_000_000, 100]);
  const two = calcCommission({ price: 1_000_000_000, commissionPct: 2.5, plCount: 2, ...DEFAULT_SPLIT[2] });
  assert.deepEqual([two.perPl, two.plTotal, two.plTotalPct, two.selling, two.sharePct], [3_750_000, 7_500_000, 30, 17_500_000, 100]);
  // Tanpa pembulatan: 13.500.000 × 2,5% = 337.500; × 15% = 50.625; 101 × 2,5% = 2,525.
  const odd = calcCommission({ price: 101, commissionPct: 2.5, plCount: 2, ...DEFAULT_SPLIT[2] });
  assert.deepEqual([odd.commission, odd.perPl, odd.plTotal, odd.selling], [2.525, 0.37875, 0.7575, 1.7675]);
  assert.equal(parseIdNumber('1.000.000.000'), 1_000_000_000);
  assert.equal(parseIdNumber('2,5'), 2.5);
});
