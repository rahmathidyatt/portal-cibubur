import { getSupabaseConfig, supabaseFetch } from '../../services/supabaseClient';
import { todayInJakarta } from '../../utils/schedule';
import { rosterFromAgents, type RosterEntry, type RosterStatus } from './roster';
import type { TrainingAgent } from './training';

/** Contoh untuk mode demo (tanpa Supabase) saja. */
const DEMO: TrainingAgent[] = [
  { id: '1', name: 'CONTOH SATU (AAAA)', scores: {}, pending: { negosiasi: '2026-12-14', 'bisnis-bersama': '2026-12-14' } },
  { id: '2', name: 'CONTOH DUA (BBBB)', scores: {}, pending: { 'bisnis-bersama': '2026-12-14' } },
  { id: '3', name: 'CONTOH TIGA (CCCC)', scores: {}, pending: { negosiasi: '2026-12-14' } },
  { id: '4', name: 'CONTOH EMPAT (DDDD)', scores: { negosiasi: 85 }, pending: {}, scoredBatch: { negosiasi: '2026-11-30' } },
  { id: '5', name: 'CONTOH LIMA (EEEE)', scores: { negosiasi: 45 }, pending: {}, scoredBatch: { negosiasi: '2026-11-30' } }
];

/** Daftar dari Rekap Training lewat fungsi publik (hanya nama, batch, status; tanpa nilai). */
export async function loadRoster(): Promise<RosterEntry[]> {
  const config = getSupabaseConfig();
  if (!config) return rosterFromAgents(DEMO, { start: '2026-12-14', end: '2026-12-17' }, todayInJakarta());
  const res = await supabaseFetch(config, 'rest/v1/rpc/public_training_roster', { method: 'POST', body: '{}' });
  const rows = (await res.json()) as { batch_start: string; batch_end: string; name: string; status: RosterStatus }[];
  return rows.map((r) => ({ batchStart: r.batch_start, batchEnd: r.batch_end, name: r.name, status: r.status }));
}
