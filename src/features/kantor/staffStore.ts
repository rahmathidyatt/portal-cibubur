import type { AdminAuth } from '../../services/bookingStore';
import { DEMO_ADMIN } from '../../services/auth';
import { getSupabaseConfig, readLocal, SupabaseRequestError, writeLocal } from '../../services/supabaseClient';

/** Akun staf (admin portal) yang dikelola super admin. */
export interface StaffAccount {
  id: string;
  email: string;
  created_at: string | null;
  last_sign_in_at: string | null;
  disabled: boolean;
  super_admin: boolean;
  me: boolean;
}

export type StaffAction = 'reset_password' | 'disable' | 'enable' | 'delete';

const ERRORS: Record<string, string> = {
  forbidden: 'Hanya super admin yang bisa mengelola staf.',
  email: 'Format email tidak valid.',
  password: 'Kata sandi minimal 8 karakter.',
  protected: 'Akun Anda sendiri dan akun super admin tidak bisa diubah dari sini.',
  not_found: 'Akun tidak ditemukan.',
  not_staff: 'Akun ini bukan admin portal.'
};

const LOCAL_KEY = 'portal-cibubur:demo-staff';

/** Mode demo (tanpa Supabase): daftar staf tersimpan di perangkat. */
function local(action: string, payload: Record<string, unknown>): unknown {
  const me: StaffAccount = { id: 'demo-0', email: DEMO_ADMIN.email, created_at: null, last_sign_in_at: new Date().toISOString(), disabled: false, super_admin: true, me: true };
  const others = readLocal<StaffAccount[]>(LOCAL_KEY, []);
  if (action === 'list') return { staff: [me, ...others] };
  if (action === 'create') {
    const email = String(payload.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(ERRORS.email);
    if (String(payload.password).length < 8) throw new Error(ERRORS.password);
    if (![me, ...others].some((s) => s.email === email))
      others.push({ id: `demo-${Date.now()}`, email, created_at: new Date().toISOString(), last_sign_in_at: null, disabled: false, super_admin: false, me: false });
    writeLocal(LOCAL_KEY, others);
    return { ok: true };
  }
  const i = others.findIndex((s) => s.id === payload.id);
  if (i < 0) throw new Error(ERRORS.protected);
  if (action === 'disable' || action === 'enable') others[i] = { ...others[i], disabled: action === 'disable' };
  if (action === 'delete') others.splice(i, 1);
  if (action === 'reset_password' && String(payload.password).length < 8) throw new Error(ERRORS.password);
  writeLocal(LOCAL_KEY, others);
  return { ok: true };
}

async function call(action: string, payload: Record<string, unknown>, auth: AdminAuth): Promise<unknown> {
  const config = getSupabaseConfig();
  if (!config) return local(action, payload);
  const res = await fetch(`${config.url}/functions/v1/kelola-staf`, {
    method: 'POST',
    headers: { apikey: config.anonKey, Authorization: `Bearer ${auth.accessToken ?? config.anonKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload })
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new SupabaseRequestError(ERRORS[data.error ?? ''] ?? 'Permintaan gagal. Coba lagi.', res.status, data.error ?? '');
  return data;
}

export async function listStaff(auth: AdminAuth): Promise<StaffAccount[]> {
  return ((await call('list', {}, auth)) as { staff: StaffAccount[] }).staff;
}

export async function createStaff(email: string, password: string, auth: AdminAuth): Promise<void> {
  await call('create', { email, password }, auth);
}

export async function updateStaff(id: string, action: StaffAction, auth: AdminAuth, password?: string): Promise<void> {
  await call(action, { id, password }, auth);
}

/** Kata sandi sementara yang mudah dibacakan: huruf & angka tanpa yang mirip (0/O, 1/l). */
export function generatePassword(length = 10): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const buf = new Uint32Array(length);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => chars[n % chars.length]).join('');
}
