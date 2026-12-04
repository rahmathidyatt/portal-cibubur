import {
  getSupabaseConfig,
  readLocal,
  supabaseFetch,
  SupabaseRequestError,
  writeLocal,
  type SupabaseConfig
} from './supabaseClient';

export interface AdminSession {
  email: string;
  /** Token Supabase; kosong pada mode demo lokal. */
  accessToken: string | null;
  /** Token pembaruan: sesi tetap aktif sampai admin menekan Keluar. */
  refreshToken?: string | null;
  expiresAt: number; // epoch ms (masa berlaku token akses)
}

export interface AuthService {
  readonly mode: 'supabase' | 'local';
  /** Sesi tersimpan (bisa sudah lewat masa token aksesnya; perbarui dengan refresh). */
  getSession(): AdminSession | null;
  signIn(email: string, password: string): Promise<AdminSession>;
  /** Perbarui token akses memakai token pembaruan. Gagal permanen → null (harus login ulang). */
  refresh(session: AdminSession): Promise<AdminSession | null>;
  signOut(): Promise<void>;
}

export const SESSION_KEY = 'portal-cibubur:admin-session';

/** Akun demo, hanya berlaku saat Supabase belum disambungkan (data hanya di browser ini). */
export const DEMO_ADMIN = { email: 'admin@demo.local', password: 'admin123' } as const;
/** Akun demo peran Messenger (mode demo saja), untuk mencoba tampilan khusus messenger. */
export const DEMO_MESSENGER = { email: 'messenger@demo.local', password: 'messenger123' } as const;

/** Sesi tetap dianggap ada selama punya token pembaruan (atau token akses masih berlaku). */
export function isRestorable(session: AdminSession | null): session is AdminSession {
  if (!session || typeof session.expiresAt !== 'number' || typeof session.email !== 'string') return false;
  return Boolean(session.refreshToken) || session.expiresAt > Date.now();
}

function loadSession(): AdminSession | null {
  const session = readLocal<AdminSession | null>(SESSION_KEY, null);
  return isRestorable(session) ? session : null;
}

function save(session: AdminSession | null): void {
  writeLocal(SESSION_KEY, session);
}

function createLocalAuth(): AuthService {
  const LONG = 365 * 24 * 60 * 60 * 1000;
  return {
    mode: 'local',
    getSession: loadSession,
    async signIn(email, password) {
      const demo = [DEMO_ADMIN, DEMO_MESSENGER].find((d) => d.email === email.trim().toLowerCase() && d.password === password);
      if (!demo) throw new Error('Email atau kata sandi salah.');
      const session: AdminSession = { email: demo.email, accessToken: null, refreshToken: 'demo', expiresAt: Date.now() + LONG };
      save(session);
      return session;
    },
    async refresh(session) {
      const next = { ...session, expiresAt: Date.now() + LONG };
      save(next);
      return next;
    },
    async signOut() {
      save(null);
    }
  };
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user?: { email?: string };
}

function createSupabaseAuth(config: SupabaseConfig): AuthService {
  const isAdmin = async (accessToken: string) => {
    const check = await supabaseFetch(config, 'rest/v1/rpc/is_portal_admin', {
      method: 'POST',
      accessToken,
      body: '{}'
    });
    return (await check.json()) as boolean;
  };
  const logout = (accessToken: string) =>
    // scope=local: hanya sesi ini; perangkat lain yang sedang masuk tidak ikut keluar.
    supabaseFetch(config, 'auth/v1/logout?scope=local', { method: 'POST', accessToken }).catch(() => undefined);
  const toSession = (data: TokenResponse, fallbackEmail: string): AdminSession => ({
    email: data.user?.email ?? fallbackEmail,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    // Dikurangi 1 menit agar token tidak kedaluwarsa di tengah permintaan.
    expiresAt: Date.now() + (data.expires_in - 60) * 1000
  });

  return {
    mode: 'supabase',
    getSession: loadSession,
    async signIn(email, password) {
      let data: TokenResponse;
      try {
        const res = await supabaseFetch(config, 'auth/v1/token?grant_type=password', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password })
        });
        data = (await res.json()) as TokenResponse;
      } catch (err) {
        if (err instanceof SupabaseRequestError && err.status === 400) throw new Error('Email atau kata sandi salah.');
        throw err;
      }
      // Akun harus terdaftar di tabel portal_admins agar boleh mengelola data.
      if (!(await isAdmin(data.access_token))) {
        await logout(data.access_token);
        throw new Error('Akun ini belum terdaftar sebagai admin portal.');
      }
      const session = toSession(data, email.trim());
      save(session);
      return session;
    },
    async refresh(session) {
      if (!session.refreshToken) return null;
      // Tab lain mungkin sudah memperbarui sesi: pakai yang tersimpan bila lebih baru.
      const stored = readLocal<AdminSession | null>(SESSION_KEY, null);
      if (stored?.refreshToken && stored.refreshToken !== session.refreshToken && stored.expiresAt > Date.now() + 60_000) {
        return stored;
      }
      try {
        const res = await supabaseFetch(config, 'auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          body: JSON.stringify({ refresh_token: session.refreshToken })
        });
        const next = toSession((await res.json()) as TokenResponse, session.email);
        save(next);
        return next;
      } catch (err) {
        // 400/401: token pembaruan tidak berlaku lagi → harus login ulang. Gangguan jaringan → coba lagi nanti.
        if (err instanceof SupabaseRequestError && (err.status === 400 || err.status === 401)) {
          save(null);
          return null;
        }
        throw err;
      }
    },
    async signOut() {
      const session = readLocal<AdminSession | null>(SESSION_KEY, null);
      save(null);
      if (session?.accessToken) await logout(session.accessToken);
    }
  };
}

let cached: AuthService | null = null;

export function getAuthService(): AuthService {
  if (!cached) {
    const config = getSupabaseConfig();
    cached = config ? createSupabaseAuth(config) : createLocalAuth();
  }
  return cached;
}
