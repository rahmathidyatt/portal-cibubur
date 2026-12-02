import { useEffect, useState } from 'react';
import { useAdmin } from '../../hooks/useAdmin';
import { DEMO_ADMIN } from '../../services/auth';
import { getSupabaseConfig, supabaseFetch } from '../../services/supabaseClient';

/** Hasil cek per email (sekali per sesi halaman). */
const cache = new Map<string, Promise<boolean>>();

/**
 * Super admin (uji coba): email terdaftar di tabel portal_super_admins (tidak bisa dibaca dari luar),
 * dicek lewat fungsi is_super_admin(). Mode demo: akun demo. null = masih dicek.
 */
export function useIsSuperAdmin(): boolean | null {
  const { session, auth } = useAdmin();
  const email = session?.email?.toLowerCase() ?? null;
  const [result, setResult] = useState<{ email: string | null; value: boolean | null }>({ email: null, value: null });

  useEffect(() => {
    if (!email || !auth.isAdmin) return;
    const config = getSupabaseConfig();
    if (!config) {
      setResult({ email, value: email === DEMO_ADMIN.email });
      return;
    }
    let alive = true;
    if (!cache.has(email)) {
      cache.set(
        email,
        supabaseFetch(config, 'rest/v1/rpc/is_super_admin', { method: 'POST', accessToken: auth.accessToken, body: '{}' })
          .then(async (res) => (await res.json()) === true)
          .catch(() => {
            cache.delete(email);
            return false;
          })
      );
    }
    void cache.get(email)!.then((value) => alive && setResult({ email, value }));
    return () => {
      alive = false;
    };
  }, [email, auth]);

  if (!email) return false;
  return result.email === email ? result.value : null;
}
