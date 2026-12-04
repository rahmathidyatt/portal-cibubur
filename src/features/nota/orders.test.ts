import assert from 'node:assert/strict';
import test from 'node:test';
import { dueLabel, parseIdDate, parseIdDateTime, sortOrders, taskText, type MessengerOrder } from './orders';

test('tanggal dari Google Form (dd/mm/yyyy, WIB)', () => {
  assert.equal(parseIdDate('14/07/2026'), '2026-07-14');
  assert.equal(parseIdDate('31/02/2026'), null);
  assert.equal(parseIdDateTime('20/07/2026 8:07:42'), '2026-07-20T08:07:42+07:00');
  assert.equal(parseIdDateTime('03/12/2026 17:11:47'), '2026-12-03T17:11:47+07:00');
});

test('label jadwal, tugas, dan urutan order', () => {
  assert.deepEqual(dueLabel('2026-12-03', '2026-12-03'), { text: 'Hari ini', tone: 'today' });
  assert.equal(dueLabel('2026-12-01', '2026-12-03').tone, 'late');
  assert.equal(dueLabel('2026-12-04', '2026-12-03').text, 'Besok');
  assert.equal(taskText({ task: 'Pasang banner, Lainnya :', task_other: 'Ambil banner lama' }), 'Pasang banner · Ambil banner lama');
  assert.equal(taskText({ task: 'Lainnya :', task_other: '' }), 'Tugas lainnya');
  const o = (id: number, status: MessengerOrder['status'], work_date: string): MessengerOrder => ({
    id, status, work_date, submitted_at: '2026-12-01T00:00:00+07:00', email: null, agent: '', unit: '', address: '', task: '', task_other: null, owner_confirmed: null, status_by: null, status_at: null
  });
  assert.deepEqual(sortOrders([o(1, 'selesai', '2026-12-01'), o(2, 'belum', '2026-12-05'), o(3, 'belum', '2026-12-03'), o(4, 'proses', '2026-12-02')]).map((x) => x.id), [3, 2, 4, 1]);
});
