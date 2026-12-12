/** Order Smart Messenger dari Google Form "FORM ORDER SMART MESSENGER HUB CIBUBUR". */

export type OrderStatus = 'belum' | 'proses' | 'selesai';

export interface MessengerOrder {
  id: number;
  submitted_at: string; // ISO
  email: string | null;
  agent: string;
  unit: string;
  work_date: string | null; // YYYY-MM-DD
  address: string;
  task: string;
  task_other: string | null;
  owner_confirmed: string | null;
  status: OrderStatus;
  status_by: string | null;
  status_at: string | null;
}

export const STATUS_LABEL: Record<OrderStatus, string> = { belum: 'Belum dikerjakan', proses: 'Sedang dikerjakan', selesai: 'Selesai' };
export const STATUS_ORDER: OrderStatus[] = ['belum', 'proses', 'selesai'];

/** "11/07/2026" → "2026-07-11" (null bila tidak valid). */
export function parseIdDate(text: string): string | null {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text ?? '');
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "11/07/2026 14:54:25" (WIB) → ISO dengan zona +07:00. */
export function parseIdDateTime(text: string): string | null {
  const date = parseIdDate(text);
  if (!date) return null;
  const t = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/.exec(text.trim());
  const hh = String(t ? Number(t[1]) : 0).padStart(2, '0');
  return `${date}T${hh}:${t?.[2] ?? '00'}:${(t?.[3] ?? '00').padStart(2, '0')}+07:00`;
}

/** Urutan tampil: belum → proses → selesai; dalam status, tanggal pengerjaan terdekat dulu (selesai: terbaru dulu). */
export function sortOrders(list: MessengerOrder[]): MessengerOrder[] {
  const rank = (s: OrderStatus) => STATUS_ORDER.indexOf(s);
  return [...list].sort((a, b) => {
    if (a.status !== b.status) return rank(a.status) - rank(b.status);
    const da = a.work_date ?? a.submitted_at.slice(0, 10);
    const db = b.work_date ?? b.submitted_at.slice(0, 10);
    if (da !== db) return a.status === 'selesai' ? (da < db ? 1 : -1) : da < db ? -1 : 1;
    return a.submitted_at < b.submitted_at ? 1 : -1;
  });
}

/** Label tanggal pengerjaan relatif terhadap hari ini (YYYY-MM-DD, WIB). */
export function dueLabel(workDate: string | null, today: string): { text: string; tone: 'late' | 'today' | 'soon' | 'later' | 'none' } {
  if (!workDate) return { text: 'Tanpa tanggal', tone: 'none' };
  const diff = Math.round((Date.parse(`${workDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  if (diff < 0) return { text: `Lewat ${-diff} hari`, tone: 'late' };
  if (diff === 0) return { text: 'Hari ini', tone: 'today' };
  if (diff === 1) return { text: 'Besok', tone: 'soon' };
  return { text: `${diff} hari lagi`, tone: diff <= 3 ? 'soon' : 'later' };
}

/** Gabungan tugas dari pilihan & isian "tugas lainnya". */
export function taskText(o: Pick<MessengerOrder, 'task' | 'task_other'>): string {
  const base = o.task.replace(/,?\s*Lainnya\s*:?\s*$/i, '').trim();
  const other = (o.task_other ?? '').trim();
  return [base, other].filter(Boolean).join(' · ') || 'Tugas lainnya';
}

/** Bulan masuk order (WIB), "YYYY-MM". */
export const orderMonth = (o: MessengerOrder) => new Date(Date.parse(o.submitted_at) + 7 * 3600_000).toISOString().slice(0, 7);

/** Cocok dengan kata kunci (agen, unit, alamat, tugas). */
export function matchesOrder(o: MessengerOrder, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [o.agent, o.unit, o.address, o.task, o.task_other ?? ''].join(' ').toLowerCase().includes(q);
}

/** Order → isian awal Nota (nama agen tanpa kode, alamat, tugas, tanggal). */
export function orderToNota(o: MessengerOrder): {
  orderId: number;
  namaAgent: string;
  alamat: string;
  tugas: string;
  tglRequest: string;
  estimasi: string | null;
} {
  return {
    orderId: o.id,
    namaAgent: o.agent.replace(/\s*\([^)]*\)\s*$/, '').trim().toUpperCase(),
    alamat: o.address.trim(),
    tugas: taskText(o),
    tglRequest: new Date(Date.parse(o.submitted_at) + 7 * 3600_000).toISOString().slice(0, 10),
    estimasi: o.work_date
  };
}
