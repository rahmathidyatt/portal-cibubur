/** Status kehadiran admin (tabel admin_presence) dan aturan super admin. */
import type { Zona } from './time';

export type PresenceState = 'aktif' | 'idle' | 'offline';
export type AvatarStyle = 'pendek' | 'panjang' | 'hijab';

export interface PresenceRow {
  email: string;
  display_name: string | null;
  city: string | null;
  tz: Zona | null;
  sholat_optin: boolean | null;
  avatar_style: AvatarStyle | null;
  shirt_color: string | null;
  route: string | null;
  state: PresenceState | null;
  idle_since: string | null;
  last_seen: string | null;
}

export const OFFLINE_AFTER_MS = 2 * 60_000;
export const IDLE_AFTER_MS = 3 * 60_000;
export const LONG_IDLE_AFTER_MS = 10 * 60_000;

/** Status yang dikirim heartbeat: tab aktif = aktif; tidak aktif ≥ 3 menit = idle (dengan waktu mulai). */
export function heartbeatState(hiddenSince: number | null, now: number): { state: PresenceState; idle_since: string | null } {
  if (hiddenSince === null || now - hiddenSince < IDLE_AFTER_MS) return { state: 'aktif', idle_since: null };
  return { state: 'idle', idle_since: new Date(hiddenSince).toISOString() };
}

export type Activity = 'offline' | 'aktif' | 'idlePendek' | 'idlePanjang';

/** Cara halaman Kantor membaca satu baris kehadiran. */
export function activityOf(row: PresenceRow, now: number): Activity {
  const seen = row.last_seen ? Date.parse(row.last_seen) : NaN;
  if (!row.state || row.state === 'offline' || !Number.isFinite(seen) || now - seen > OFFLINE_AFTER_MS) return 'offline';
  if (row.state === 'aktif') return 'aktif';
  const since = row.idle_since ? Date.parse(row.idle_since) : seen;
  return now - since > LONG_IDLE_AFTER_MS ? 'idlePanjang' : 'idlePendek';
}

/** Nama tampilan: isian profil, atau bagian depan email. */
export function displayNameOf(row: Pick<PresenceRow, 'display_name' | 'email'>): string {
  const n = row.display_name?.trim();
  if (n) return n;
  const local = row.email.split('@')[0] ?? row.email;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/** Angka tetap dari teks (untuk pilihan acak yang konsisten, mis. toilet/pantry, warna kulit). */
export function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
