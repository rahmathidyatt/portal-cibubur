import type { AdminAuth } from '../../services/bookingStore';
import { getSupabaseConfig, readLocal, supabaseFetch, writeLocal } from '../../services/supabaseClient';
import type { PresenceRow } from './presence';

/** Isian profil kantor (disimpan di baris admin_presence milik admin sendiri). */
export type PresenceProfile = Pick<PresenceRow, 'display_name' | 'city' | 'tz' | 'sholat_optin' | 'avatar_style' | 'shirt_color'>;
export type Heartbeat = Pick<PresenceRow, 'route' | 'state' | 'idle_since'>;

const LOCAL_KEY = 'portal-cibubur:admin-presence';
const COLUMNS = 'email,display_name,city,tz,sholat_optin,avatar_style,shirt_color,route,state,idle_since,last_seen';

function localRows(): PresenceRow[] {
  const rows = readLocal<PresenceRow[]>(LOCAL_KEY, []);
  return Array.isArray(rows) ? rows : [];
}
function localUpsert(email: string, patch: Partial<PresenceRow>): void {
  const rows = localRows();
  const i = rows.findIndex((r) => r.email.toLowerCase() === email.toLowerCase());
  const base: PresenceRow = {
    email,
    display_name: null,
    city: null,
    tz: 'WIB',
    sholat_optin: false,
    avatar_style: null,
    shirt_color: null,
    route: null,
    state: null,
    idle_since: null,
    last_seen: null
  };
  const next = { ...(i >= 0 ? rows[i] : base), ...patch };
  if (i >= 0) rows[i] = next;
  else rows.push(next);
  writeLocal(LOCAL_KEY, rows);
}

async function upsert(email: string, patch: Partial<PresenceRow>, accessToken: string | null): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return localUpsert(email, patch);
  await supabaseFetch(config, 'rest/v1/admin_presence?on_conflict=email', {
    method: 'POST',
    accessToken,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ email: email.toLowerCase(), ...patch })
  });
}

/** Kirim status kehadiran (dipanggil tiap 30 detik & saat pindah menu). */
export function sendHeartbeat(email: string, hb: Heartbeat, auth: AdminAuth): Promise<void> {
  return upsert(email, { ...hb, last_seen: new Date().toISOString() }, auth.accessToken);
}

/** Tandai offline (saat keluar), supaya avatar langsung keluar lewat pintu. */
export function sendOffline(email: string, accessToken: string | null): Promise<void> {
  return upsert(email, { state: 'offline', idle_since: null, last_seen: new Date().toISOString() }, accessToken).catch(() => undefined);
}

export function saveProfile(email: string, profile: PresenceProfile, auth: AdminAuth): Promise<void> {
  return upsert(email, profile, auth.accessToken);
}

export async function listPresence(auth: AdminAuth): Promise<PresenceRow[]> {
  const config = getSupabaseConfig();
  if (!config) return localRows();
  const res = await supabaseFetch(config, `rest/v1/admin_presence?select=${COLUMNS}`, { accessToken: auth.accessToken });
  return (await res.json()) as PresenceRow[];
}

export async function getMyPresence(email: string, auth: AdminAuth): Promise<PresenceRow | null> {
  const config = getSupabaseConfig();
  if (!config) return localRows().find((r) => r.email.toLowerCase() === email.toLowerCase()) ?? null;
  const res = await supabaseFetch(config, `rest/v1/admin_presence?select=${COLUMNS}&email=eq.${encodeURIComponent(email.toLowerCase())}`, {
    accessToken: auth.accessToken
  });
  const rows = (await res.json()) as PresenceRow[];
  return rows[0] ?? null;
}
