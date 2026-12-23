import test from 'node:test';
import assert from 'node:assert/strict';
import { ageAt, submittedLabel, testDateIso, testDateLabel } from './discStore';

test('tanggal tes & usia otomatis dari tanggal lahir', () => {
  assert.equal(testDateIso('23/12/2026 10:06:34'), '2026-12-23');
  assert.equal(testDateIso('3/1/2027 9:00:00'), '2027-01-03');
  assert.equal(testDateLabel('23/12/2026 10:06:34'), '23 Desember 2026');
  assert.equal(submittedLabel('23/12/2026 9:52:35'), '23 Desember 2026, 09.52');
  assert.equal(ageAt('1986-12-23', '2026-12-23'), '40'); // tepat ulang tahun
  assert.equal(ageAt('1986-12-24', '2026-12-23'), '39'); // sehari sebelum ulang tahun
  assert.equal(ageAt('1986-06-10', '2026-12-23'), '40');
  assert.equal(ageAt('', '2026-12-23'), '');
  assert.equal(ageAt('2030-01-01', '2026-12-23'), '');
});
