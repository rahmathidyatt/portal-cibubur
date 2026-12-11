import { useEffect, useState } from 'react';
import { useAdmin } from '../../hooks/useAdmin';
import { DEMO_MESSENGER } from '../../services/auth';
import { getSupabaseConfig, supabaseFetch } from '../../services/supabaseClient';
import { STAFF_LINKS } from '../../components/ReservationMenu';
import type { PortalRoute } from '../../hooks/useHashRoute';
import { localRole, type StaffRole } from './staffStore';

const cache = new Map<string, Promise<StaffRole>>();

/** Menu yang boleh dibuka peran Messenger: semua sub menu di grup Messenger. */
export const MESSENGER_ROUTES: ReadonlySet<PortalRoute> = new Set(STAFF_LINKS.filter((l) => l.group === 'Smart Messenger').map((l) => l.route));
export const MESSENGER_HOME: PortalRoute = 'staf-messenger-order';

/**
 * Peran akun yang sedang masuk (kolom role di portal_admins, dibaca lewat fungsi my_portal_role()).
 * null = masih dicek. Bila gagal dibaca, dianggap staf (perilaku lama).
 */
export function useMyRole(): StaffRole | null {
  const { session, auth } = useAdmin();
  const email = session?.email?.toLowerCase() ?? null;
  const [result, setResult] = useState<{ email: string | null; value: StaffRole | null }>({ email: null, value: null });

  useEffect(() => {
    if (!email || !auth.isAdmin) return;
    const config = getSupabaseConfig();
    if (!config) {
      setResult({ email, value: email === DEMO_MESSENGER.email ? 'messenger' : localRole(email) });
      return;
    }
    let alive = true;
    if (!cache.has(email)) {
      cache.set(
        email,
        supabaseFetch(config, 'rest/v1/rpc/my_portal_role', { method: 'POST', accessToken: auth.accessToken, body: '{}' })
          .then(async (res) => ((await res.json()) === 'messenger' ? 'messenger' : 'staf') as StaffRole)
          .catch(() => {
            cache.delete(email);
            return 'staf' as StaffRole;
          })
      );
    }
    void cache.get(email)!.then((value) => alive && setResult({ email, value }));
    return () => {
      alive = false;
    };
  }, [email, auth]);

  if (!email) return null;
  return result.email === email ? result.value : null;
}
