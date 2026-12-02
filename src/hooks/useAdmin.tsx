import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getAuthService, isRestorable, SESSION_KEY, type AdminSession } from '../services/auth';
import type { AdminAuth } from '../services/bookingStore';
import { sendOffline } from '../features/kantor/presenceStore';

interface AdminContextValue {
  session: AdminSession | null;
  isAdmin: boolean;
  /** Dipakai saat memanggil penyimpanan data. */
  auth: AdminAuth;
  authMode: 'supabase' | 'local';
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

/** Perbarui token akses 2 menit sebelum habis. */
const EARLY_MS = 2 * 60 * 1000;

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const service = getAuthService();
  const [session, setSession] = useState<AdminSession | null>(() => service.getSession());
  // Sesi tersimpan yang token aksesnya sudah habis: pulihkan dulu sebelum halaman memuat data.
  const [restoring, setRestoring] = useState<boolean>(() => {
    const s = service.getSession();
    return Boolean(s && s.expiresAt - Date.now() < EARLY_MS);
  });
  const refreshing = useRef<Promise<void> | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const refreshNow = useCallback(() => {
    const current = sessionRef.current;
    if (!current || refreshing.current) return refreshing.current ?? Promise.resolve();
    refreshing.current = service
      .refresh(current)
      .then((next) => setSession(next))
      .catch(() => {
        /* gangguan jaringan: sesi tetap, dicoba lagi nanti */
      })
      .finally(() => {
        refreshing.current = null;
        setRestoring(false);
      });
    return refreshing.current;
  }, [service]);

  // Jadwalkan pembaruan token sebelum habis; periksa juga saat tab kembali aktif atau online.
  useEffect(() => {
    if (!session) {
      setRestoring(false);
      return;
    }
    const wait = Math.max(0, session.expiresAt - Date.now() - EARLY_MS);
    const timer = window.setTimeout(() => void refreshNow(), wait);
    const check = () => {
      const s = sessionRef.current;
      if (s && s.expiresAt - Date.now() < EARLY_MS) void refreshNow();
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
      window.removeEventListener('focus', check);
    };
  }, [session, refreshNow]);

  // Sinkron antar tab: login/keluar/pembaruan di tab lain ikut berlaku di tab ini.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SESSION_KEY) return;
      try {
        const next = e.newValue ? (JSON.parse(e.newValue) as AdminSession) : null;
        setSession(isRestorable(next) ? next : null);
      } catch {
        setSession(null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setSession(await service.signIn(email, password));
    },
    [service]
  );
  const signOut = useCallback(async () => {
    // Kantor: tandai offline dulu (selagi token masih berlaku) supaya avatar langsung keluar.
    const current = sessionRef.current;
    if (current) await sendOffline(current.email, current.accessToken);
    await service.signOut();
    setSession(null);
  }, [service]);

  const value = useMemo<AdminContextValue>(() => {
    // Sesi tetap aktif selama ada token pembaruan; token akses diperbarui otomatis di latar belakang.
    const active = session && isRestorable(session) ? session : null;
    return {
      session: active,
      isAdmin: Boolean(active),
      auth: { isAdmin: Boolean(active), accessToken: active?.accessToken ?? null },
      authMode: service.mode,
      signIn,
      signOut
    };
  }, [session, service.mode, signIn, signOut]);

  // Selama memulihkan sesi (biasanya < 1 detik) halaman ditahan supaya tidak memuat data dengan token lama.
  if (restoring) {
    return (
      <div className="grid min-h-screen place-items-center bg-stone-50 text-sm text-slate-500" role="status">
        Memulihkan sesi admin…
      </div>
    );
  }

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
};

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin harus dipakai di dalam <AdminProvider>.');
  return ctx;
}
