import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { buildOrderRekapPdf, rekapRows } from './orderRekapPdf';
import { latestNotaByOrder, type SavedNota } from './notaModel';
import type { MessengerOrder } from './orders';

const order = (id: number, at: string): MessengerOrder => ({
  id,
  submitted_at: at,
  email: null,
  agent: `Agen Contoh ${id} (ABCD)`,
  unit: 'UNIT CONTOH',
  work_date: '2026-11-03',
  address: 'Jl. Contoh Panjang Sekali Nomor 12, Cluster Fiktif Blok Z9 No. 99, Kecamatan Rekaan — Kabupaten Uji',
  task: 'Pasang banner',
  task_other: null,
  owner_confirmed: 'YA',
  status: 'selesai',
  status_by: null,
  status_at: null
});

const nota = (id: string, orderId: number, at: string, total: number): SavedNota => ({
  id,
  order_id: orderId,
  data: {} as SavedNota['data'],
  agent: 'X',
  total,
  distance_km: 12.4,
  status: 'terkirim',
  created_by: null,
  created_at: at,
  sent_by: null,
  sent_at: null
});

test('rekap memakai nota terakhir per order & urut tanggal masuk', () => {
  const map = latestNotaByOrder([nota('a', 1, '2026-11-01T01:00:00Z', 10000), nota('b', 1, '2026-11-02T01:00:00Z', 17400)]);
  const rows = rekapRows([order(2, '2026-11-02T03:00:00Z'), order(1, '2026-10-31T20:00:00Z')], map);
  assert.equal(rows[0].agen, 'Agen Contoh 1 (ABCD)');
  assert.equal(rows[0].masuk, '2026-11-01'); // 20.00 UTC = 03.00 WIB esok hari
  assert.equal(rows[0].biaya, 17400);
  assert.equal(rows[1].km, null);
});

test('PDF rekap terbentuk & berpindah halaman untuk banyak baris', async () => {
  const orders = Array.from({ length: 80 }, (_, i) => order(i + 1, `2026-11-${String((i % 28) + 1).padStart(2, '0')}T02:00:00Z`));
  const bytes = await buildOrderRekapPdf(rekapRows(orders, new Map()), { subtitle: 'November 2026 · Semua status', printedAt: '11 Des 2026' });
  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 3);
  assert.deepEqual(doc.getPage(0).getSize(), { width: 842, height: 595 });
});
