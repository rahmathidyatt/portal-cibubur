import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatWibDateTime, isDue, nextOccurrence, normalizePhone, trainingSchedules, validateBc, waSendLink, wibIso, wibParts } from './bc';

test('waktu WIB', () => {
  const iso = wibIso('2026-11-23', '09.00');
  assert.equal(iso, '2026-11-23T02:00:00.000Z');
  assert.deepEqual(wibParts(iso), { date: '2026-11-23', time: '09:00' });
  assert.equal(formatWibDateTime(iso), 'Senin, 23 Nov 2026 · 09.00 WIB');
});

test('jadwal berulang melompati waktu yang sudah lewat', () => {
  const start = wibIso('2026-11-16', '08:00');
  const now = new Date(wibIso('2026-11-24', '10:00'));
  assert.equal(nextOccurrence(start, 'weekly', now), wibIso('2026-11-30', '08:00'));
  assert.equal(nextOccurrence(start, 'daily', now), wibIso('2026-11-25', '08:00'));
  assert.equal(nextOccurrence(start, 'none', now), null);
  assert.equal(nextOccurrence(wibIso('2026-01-31', '09:00'), 'monthly', new Date(wibIso('2026-02-01', '00:00'))), wibIso('2026-02-28', '09:00'));
});

test('BC jatuh tempo & tautan WA', () => {
  const now = new Date('2026-11-21T10:00:00Z');
  assert.equal(isDue({ status: 'active', nextAt: '2026-11-21T09:59:00Z' }, now), true);
  assert.equal(isDue({ status: 'done', nextAt: '2026-11-21T09:59:00Z' }, now), false);
  assert.equal(normalizePhone('0812-2496 2159'), '6281224962159');
  assert.equal(waSendLink('Halo & salam', '62812'), 'https://wa.me/62812?text=Halo%20%26%20salam');
  assert.equal(waSendLink('Hi'), 'https://wa.me/?text=Hi');
});

test('validasi & BC training otomatis', () => {
  const now = new Date('2026-11-21T10:00:00Z');
  const d = { title: 'Co-Broking', message: 'Halo', targetId: null, nextAt: '2026-11-20T00:00:00Z', repeat: 'none' as const };
  assert.match(validateBc(d, 'manual', now, true) ?? '', /belum lewat/);
  assert.equal(validateBc({ ...d, nextAt: '2026-11-22T00:00:00Z' }, 'manual', now, true), null);
  const t = trainingSchedules('2026-11-23');
  assert.equal(t[0].nextAt, wibIso('2026-11-20', '09:00'));
  assert.equal(t[1].nextAt, wibIso('2026-11-22', '17:00'));
  assert.equal(t[1].sourceKey, 'training:2026-11-23:group');
});

import { floortimeFirstAt, FLOORTIME_BC } from './bc';
import { buildFloortimeBc } from '../floortime/floortimeBc';

test('BC floor time harian: jadwal 07.30 WIB berikutnya & isi pesan', () => {
  assert.equal(floortimeFirstAt(new Date('2026-12-10T23:00:00Z')), '2026-12-11T00:30:00.000Z');
  assert.equal(floortimeFirstAt(new Date('2026-12-11T01:00:00Z')), '2026-12-12T00:30:00.000Z');
  assert.equal(FLOORTIME_BC.kind, 'floortime-group');
  const data = {
    holidays: { '2026-12-25': 'Natal' },
    slots: [
      { key: 'a', date: '2026-12-11', shiftIndex: 1, shiftName: 'Siang', timeLabel: '12.30-17.00' },
      { key: 'b', date: '2026-12-11', shiftIndex: 0, shiftName: 'Pagi', timeLabel: '08.00-12.30' }
    ],
    assignments: { a: [{ agentId: '2', displayName: 'BUDI (BBBB)' }], b: [{ agentId: '1', displayName: 'ANI (AAAA)' }] }
  } as unknown as Parameters<typeof buildFloortimeBc>[0];
  const text = buildFloortimeBc(data, '2026-12-11', 'Selamat pagi');
  assert.match(text, /Jumat, 11 Desember 2026/);
  assert.ok(text.indexOf('*Pagi (08.00–12.30)*') < text.indexOf('*Siang (12.30–17.00)*'));
  assert.match(text, /1\. ANI \(AAAA\)/);
  assert.equal(buildFloortimeBc(data, '2026-12-25', 'Selamat pagi'), '');
  assert.equal(buildFloortimeBc(data, '2026-12-12', 'Selamat pagi'), '');
  assert.equal(buildFloortimeBc(null, '2026-12-11', 'Selamat pagi'), '');
});

test('pengingat harian: floor time & ulang tahun pukul 07.30 WIB', async () => {
  const { DAILY_BCS, dailyFirstAt } = await import('./bc');
  assert.deepEqual(
    DAILY_BCS.map((d) => d.kind),
    ['floortime-group', 'birthday-group']
  );
  assert.equal(dailyFirstAt(new Date('2026-12-10T23:00:00Z')), '2026-12-11T00:30:00.000Z');
});
