import test from 'node:test';
import assert from 'node:assert/strict';
import { BUNDLED_POINTS, cityTable, growth, latestPeriod, NATIONAL, periodLabel, prevPeriod, seriesOf } from './propertyPriceData';

test('harga properti BI: periode, pertumbuhan, tabel kota', () => {
  assert.equal(periodLabel('2026-Q3'), 'Tw III 2026');
  assert.equal(prevPeriod('2026-Q1'), '2025-Q4');
  assert.equal(prevPeriod('2026-Q3', 4), '2025-Q3');
  assert.equal(latestPeriod(BUNDLED_POINTS), '2026-Q3');
  const total = seriesOf(BUNDLED_POINTS, NATIONAL, 'total');
  assert.equal(total.length, 23);
  assert.equal(total[0].period, '2021-Q1');
  assert.equal(total.at(-1)?.value, 111.02);
  assert.equal(growth(110.59, 110.05), 0.49);
  const rows = cityTable(BUNDLED_POINTS, '2026-Q3');
  assert.equal(rows.length, 18);
  assert.equal(rows[0].region, 'Pekanbaru');
  const jabo = rows.find((r) => r.region === 'Jabodebek-Banten')!;
  assert.equal(jabo.value, 110.59);
  assert.equal(jabo.yoy, 0.49);
  assert.equal(jabo.qtq, 0.09);
});
