import type { AdminAuth } from '../../services/bookingStore';
import { getSupabaseConfig, readLocal, supabaseFetch, writeLocal } from '../../services/supabaseClient';
import { addBeat, type ActivityRow } from './activityLog';
import type { Zona } from './time';

const LOCAL_KEY = 'portal-cibubur:admin-activity';
const PRESENCE_KEY = 'portal-cibubur:admin-presence';

const localRows = (): ActivityRow[] => {
  const rows = readLocal<ActivityRow[]>(LOCAL_KEY, []);
  return Array.isArray(rows) ? rows : [];
};

/** Catat menu yang sedang dibuka. Server sendiri yang menentukan apakah sedang di luar jam kerja. */
export async function logActivity(email: string, menu: string, auth: AdminAuth): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) {
    const me = readLocal<{ email: string; tz?: Zona }[]>(PRESENCE_KEY, []).find((r) => r.email.toLowerCase() === email.toLowerCase());
    writeLocal(LOCAL_KEY, addBeat(localRows(), email.toLowerCase(), menu, me?.tz ?? 'WIB', Date.now()));
    return;
  }
  await supabaseFetch(config, 'rest/v1/rpc/log_admin_activity', {
    method: 'POST',
    accessToken: auth.accessToken,
    body: JSON.stringify({ p_menu: menu })
  });
}

/** Catatan 3 bulan terakhir (khusus super admin). */
export async function listActivity(auth: AdminAuth): Promise<ActivityRow[]> {
  const config = getSupabaseConfig();
  if (!config) return localRows();
  const res = await supabaseFetch(config, 'rest/v1/admin_activity_log?select=id,email,menu,tz,started_at,ended_at&order=started_at.desc&limit=500', {
    accessToken: auth.accessToken
  });
  return (await res.json()) as ActivityRow[];
}
