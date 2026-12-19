import { addDays, PASS_SCORE, type TrainingAgent, type TrainingBatch } from './training';

/**
 * Daftar training di beranda, diambil dari Rekap Training (agen yang didaftarkan ke batch).
 * Publik hanya melihat nama + status warna, tidak pernah nilai.
 *   terdaftar   = masih menunggu nilai batch itu (batch belum selesai)
 *   lulus       = nilai batch itu sudah masuk & semua ≥ PASS_SCORE (hijau)
 *   belum-lulus = ada nilai < PASS_SCORE, atau tidak mengikuti: ditandai "Tidak mengikuti" oleh admin
 *                 atau batch sudah selesai tetapi nilainya belum masuk (merah)
 * Batch hilang dari beranda 7 hari setelah tanggal selesai.
 */
export type RosterStatus = 'terdaftar' | 'lulus' | 'belum-lulus';

export interface RosterEntry {
  batchStart: string;
  batchEnd: string;
  name: string;
  status: RosterStatus;
}

export interface RosterGroup {
  batchStart: string;
  batchEnd: string;
  people: { name: string; status: RosterStatus }[];
}

export const KEEP_DAYS = 7;
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Versi TypeScript dari fungsi SQL public_training_roster (dipakai mode demo & tes). */
export function rosterFromAgents(agents: TrainingAgent[], batch: TrainingBatch | null, today: string): RosterEntry[] {
  const out: RosterEntry[] = [];
  for (const a of agents) {
    const missed = a.missed ?? {};
    const dates = new Set([...Object.values(a.pending), ...Object.values(a.scoredBatch ?? {}), ...Object.values(missed)].filter(isDate));
    for (const d of dates) {
      const end = batch && batch.start === d ? batch.end : addDays(d, 3);
      if (addDays(end, KEEP_DAYS) < today) continue;
      const pending = Object.values(a.pending).includes(d);
      const ended = end < today;
      const scored = Object.entries(a.scoredBatch ?? {}).filter(([, b]) => b === d).map(([sid]) => sid);
      const pass = scored.every((sid) => (a.scores[sid] ?? 0) >= PASS_SCORE) && !Object.values(missed).includes(d);
      const status: RosterStatus = pending && !ended ? 'terdaftar' : !pending && pass ? 'lulus' : 'belum-lulus';
      out.push({ batchStart: d, batchEnd: end, name: a.name, status });
    }
  }
  return out;
}

/** Per batch (terbaru dulu), nama urut abjad. */
export function groupRoster(entries: RosterEntry[]): RosterGroup[] {
  const map = new Map<string, RosterGroup>();
  for (const e of entries) {
    let g = map.get(e.batchStart);
    if (!g) map.set(e.batchStart, (g = { batchStart: e.batchStart, batchEnd: e.batchEnd, people: [] }));
    g.people.push({ name: e.name, status: e.status });
  }
  return [...map.values()]
    .sort((a, b) => b.batchStart.localeCompare(a.batchStart))
    .map((g) => ({ ...g, people: g.people.sort((a, b) => a.name.localeCompare(b.name)) }));
}

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Batch 14–17 Desember 2026" · lintas bulan "Batch 30 November – 3 Desember 2026" · EN: "Batch 14–17 December 2026". */
export function batchLabel(start: string, end: string, lang: 'id' | 'en'): string {
  const M = lang === 'en' ? MONTHS_EN : MONTHS_ID;
  const [y1, m1, d1] = start.split('-').map(Number);
  const [y2, m2, d2] = end.split('-').map(Number);
  if (start === end) return `Batch ${d1} ${M[m1 - 1]} ${y1}`;
  if (y1 === y2 && m1 === m2) return `Batch ${d1}–${d2} ${M[m1 - 1]} ${y1}`;
  return `Batch ${d1} ${M[m1 - 1]}${y1 === y2 ? '' : ` ${y1}`} – ${d2} ${M[m2 - 1]} ${y2}`;
}
