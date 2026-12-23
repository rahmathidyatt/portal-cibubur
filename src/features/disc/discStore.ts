import type { AdminAuth } from '../../services/bookingStore';
import { getSupabaseConfig } from '../../services/supabaseClient';

/** Satu kiriman form tes DISC (tanpa email). */
export interface DiscRow {
  timestamp: string;
  name: string;
  /** 48 huruf A–D: Paling Ada & Paling Kurang untuk nomor 1–24. */
  answers: string[];
}

const ERRORS: Record<string, string> = {
  name: 'Ketik minimal 3 huruf nama.',
  unreachable: 'Google Sheet hasil tes DISC sedang tidak bisa dibuka. Coba lagi sebentar.',
  forbidden: 'Fitur ini khusus admin. Silakan login ulang.'
};

/** Jawaban rekaan untuk mode demo (tanpa server). */
const DEMO: DiscRow = {
  timestamp: '23/12/2026 10:00:00',
  name: 'Contoh Peserta (demo)',
  answers: 'CADCADABACBAABDABADAADACDABABDDAACCDBABDACACACBD'.split('')
};

/** Cari jawaban tes DISC (mulai 1 Desember 2026) berdasarkan nama, terbaru dulu. */
export async function searchDisc(name: string, auth: AdminAuth): Promise<DiscRow[]> {
  const q = name.trim();
  if (q.length < 3) throw new Error(ERRORS.name);
  const config = getSupabaseConfig();
  if (!config) return [DEMO];
  const res = await fetch(`${config.url}/functions/v1/disc-cari`, {
    method: 'POST',
    headers: { apikey: config.anonKey, Authorization: `Bearer ${auth.accessToken ?? config.anonKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: q })
  }).catch(() => null);
  if (!res) throw new Error('Tidak ada koneksi internet.');
  const data = (await res.json().catch(() => ({}))) as { rows?: DiscRow[]; error?: string };
  if (!res.ok) throw new Error(ERRORS[data.error ?? ''] ?? 'Gagal mencari data DISC. Coba lagi.');
  return data.rows ?? [];
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** "23/12/2026 10:06:34" → "23 Desember 2026". */
export function testDateLabel(timestamp: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(timestamp.trim());
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return timestamp.trim();
  return `${Number(m[1])} ${MONTHS[Number(m[2]) - 1]} ${m[3]}`;
}

/** "23/12/2026 10:06:34" → "23 Desember 2026, 10.06". */
export function submittedLabel(timestamp: string): string {
  const t = /(\d{1,2}):(\d{2})/.exec(timestamp.split(' ').slice(1).join(' '));
  return t ? `${testDateLabel(timestamp)}, ${t[1].padStart(2, '0')}.${t[2]}` : testDateLabel(timestamp);
}

/** "23/12/2026 10:06:34" → "2026-12-23" (null bila tidak terbaca). */
export function testDateIso(timestamp: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(timestamp.trim());
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}

/** Usia (tahun penuh) pada tanggal tes dari tanggal lahir "YYYY-MM-DD"; '' bila tidak valid. */
export function ageAt(birthIso: string, onIso: string | null): string {
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthIso);
  const o = onIso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(onIso) : null;
  if (!b || !o) return '';
  let age = Number(o[1]) - Number(b[1]);
  if (Number(o[2]) < Number(b[2]) || (o[2] === b[2] && Number(o[3]) < Number(b[3]))) age--;
  return age >= 0 && age < 130 ? String(age) : '';
}
