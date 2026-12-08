import test from 'node:test';
import assert from 'node:assert/strict';
import { kprSimulation, PAYMENT_SCHEME, ppnDtp } from './marketData';

test('PPN DTP: 11% efektif, ditanggung s.d. Rp2 M, tidak berlaku > Rp5 M', () => {
  assert.deepEqual(ppnDtp(1_500_000_000), { eligible: true, ppn: 165_000_000, covered: 165_000_000, pay: 0 });
  assert.deepEqual(ppnDtp(3_000_000_000), { eligible: true, ppn: 330_000_000, covered: 220_000_000, pay: 110_000_000 });
  assert.deepEqual(ppnDtp(6_000_000_000), { eligible: false, ppn: 660_000_000, covered: 0, pay: 660_000_000 });
});

test('simulasi KPR anuitas', () => {
  const r = kprSimulation(1_000_000_000, 20, 15, 7.47, 30)!;
  assert.equal(r.loan, 800_000_000);
  // 800 jt, 7,47%/th, 180 bulan → ±Rp7,40 jt/bulan
  assert.ok(Math.abs(r.monthly - 7_402_467) < 5_000, String(r.monthly));
  assert.equal(r.totalPaid, r.monthly * 180);
  assert.ok(Math.abs(r.minIncome - r.monthly / 0.3) < 2);
  assert.equal(kprSimulation(0, 20, 15, 7, 30), null);
  assert.equal(kprSimulation(1e9, 0, 10, 0, 30)!.monthly, Math.round(1e9 / 120));
  assert.equal(Math.round(PAYMENT_SCHEME.reduce((s, p) => s + p.share, 0) * 100) / 100, 100.01);
});
