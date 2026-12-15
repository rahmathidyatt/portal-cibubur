import { useEffect, useState } from 'react';
import { useAdmin } from '../../hooks/useAdmin';
import { getSupabaseConfig, readLocal, supabaseFetch } from '../../services/supabaseClient';
import type { AdminAuth } from '../../services/bookingStore';
import { MAIN_OFFICE, officePath, type OfficeInfo, type OfficeRef } from './office';

const MAIN_INFO: OfficeInfo = { office: MAIN_OFFICE, name: 'Brighton HUB Cibubur', isSuper: false, offices: [] };
const cache = new Map<string, Promise<OfficeInfo>>();
/** Kantor akun yang sedang masuk (untuk awalan folder file); kantor utama bila belum diketahui. */
let current = MAIN_OFFICE;

export const OFFICE_CHANGED = 'office-changed';

function load(email: string, auth: AdminAuth): Promise<OfficeInfo> {
  const config = getSupabaseConfig();
  if (!config) {
    // Mode demo: kantor contoh bisa dipilih lewat localStorage (untuk melihat tampilan kantor lain).
    const demo = readLocal<OfficeRef | null>('portal-cibubur:demo-office', null);
    if (demo?.id && demo.id !== MAIN_OFFICE) return Promise.resolve({ office: demo.id, name: demo.name, isSuper: false, offices: [] });
    return Promise.resolve({ ...MAIN_INFO, isSuper: true, offices: [{ id: MAIN_OFFICE, name: MAIN_INFO.name }] });
  }
  if (!cache.has(email)) {
    cache.set(
      email,
      supabaseFetch(config, 'rest/v1/rpc/my_office_info', { method: 'POST', accessToken: auth.accessToken, body: '{}' })
        .then(async (res) => {
          const v = (await res.json()) as { office?: string; name?: string; super?: boolean; offices?: OfficeInfo['offices'] } | null;
          if (!v?.office) return MAIN_INFO;
          return { office: v.office, name: v.name ?? v.office, isSuper: Boolean(v.super), offices: v.offices ?? [] };
        })
        .catch(() => {
          cache.delete(email);
          return MAIN_INFO;
        })
    );
  }
  return cache.get(email)!;
}

/** Info kantor akun yang sedang masuk; null = masih dicek. Bukan admin = kantor utama. */
export function useMyOffice(): OfficeInfo | null {
  const { session, auth } = useAdmin();
  const email = session?.email?.toLowerCase() ?? null;
  const [state, setState] = useState<{ email: string | null; info: OfficeInfo | null }>({ email: null, info: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const on = () => setTick((t) => t + 1);
    window.addEventListener(OFFICE_CHANGED, on);
    return () => window.removeEventListener(OFFICE_CHANGED, on);
  }, []);

  useEffect(() => {
    if (!email || !auth.isAdmin) {
      current = MAIN_OFFICE;
      return;
    }
    let alive = true;
    void load(email, auth).then((info) => {
      current = info.office;
      if (alive) setState({ email, info });
    });
    return () => {
      alive = false;
    };
  }, [email, auth, tick]);

  if (!email) return MAIN_INFO;
  return state.email === email ? state.info : null;
}

/** Awalan folder file sesuai kantor akun yang sedang masuk. */
export function officeFilePath(path: string): string {
  return officePath(current, path);
}

/** Super admin: pindah kantor yang dilihat. Halaman dimuat ulang agar semua data mengikuti kantor baru. */
export async function switchOffice(office: string, auth: AdminAuth): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(config, 'rest/v1/rpc/set_active_office', {
    method: 'POST',
    accessToken: auth.accessToken,
    body: JSON.stringify({ p_office: office })
  });
  cache.clear();
  window.location.reload();
}

/** Super admin: tambah kantor baru dari nama; mengembalikan kode kantor. */
export async function createOffice(name: string, auth: AdminAuth): Promise<string> {
  const config = getSupabaseConfig();
  if (!config) throw new Error('Mode demo: kantor tidak bisa ditambah.');
  const res = await supabaseFetch(config, 'rest/v1/rpc/create_office', {
    method: 'POST',
    accessToken: auth.accessToken,
    body: JSON.stringify({ p_name: name })
  });
  const id = (await res.json()) as string;
  cache.clear();
  window.dispatchEvent(new Event(OFFICE_CHANGED));
  return id;
}

export function clearOfficeCache(): void {
  cache.clear();
  current = MAIN_OFFICE;
}
