import { useEffect, useRef } from 'react';
import { useAdmin } from '../../hooks/useAdmin';
import { heartbeatState } from './presence';
import { sendHeartbeat } from './presenceStore';

const INTERVAL_MS = 30_000;

/**
 * Kirim status kehadiran admin setiap 30 detik dan setiap pindah menu.
 * Tab tidak aktif ≥ 3 menit → idle (dengan waktu mulai), tab aktif lagi → aktif.
 * Dipasang sekali di AdminShell.
 */
export function usePresenceHeartbeat(route: string): void {
  const { session, auth } = useAdmin();
  const email = session?.email ?? null;
  const hiddenSince = useRef<number | null>(typeof document !== 'undefined' && document.hidden ? Date.now() : null);
  const latest = useRef({ route, auth });
  latest.current = { route, auth };

  useEffect(() => {
    if (!email) return;
    const beat = () => {
      const { route: r, auth: a } = latest.current;
      if (!a.isAdmin) return;
      void sendHeartbeat(email, { route: r, ...heartbeatState(hiddenSince.current, Date.now()) }, a).catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.hidden) hiddenSince.current = hiddenSince.current ?? Date.now();
      else {
        hiddenSince.current = null;
        beat();
      }
    };
    beat();
    const timer = window.setInterval(beat, INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [email]);

  // Pindah menu → langsung kirim, supaya avatar segera pindah meja.
  useEffect(() => {
    if (!email || !auth.isAdmin) return;
    void sendHeartbeat(email, { route, ...heartbeatState(hiddenSince.current, Date.now()) }, auth).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, email]);
}
