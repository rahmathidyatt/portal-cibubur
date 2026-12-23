import type { AdminAuth } from './bookingStore';
import { getSupabaseConfig, readLocal, supabaseFetch, writeLocal } from './supabaseClient';

/** Ucapan ulang tahun agen di beranda (Bahasa Indonesia & Inggris). */
export interface BirthdayWish {
  id: string;
  en: string;
}

export const DEFAULT_BIRTHDAY_WISH: BirthdayWish = {
  id: 'Semoga setiap tahun yang berlalu membawa kebijaksanaan yang lebih besar, pencapaian yang lebih tinggi, dan kebahagiaan yang lebih bermakna.',
  en: 'May each passing year bring greater wisdom, higher achievements, and more meaningful happiness.'
};

export const BIRTHDAY_WISH_CHANGED = 'birthday-wish-changed';
const LOCAL_KEY = 'portal-cibubur:birthday-wish';

function sanitize(w: Partial<BirthdayWish> | null | undefined): BirthdayWish {
  const id = (w?.id ?? '').trim();
  const en = (w?.en ?? '').trim();
  return { id: id || DEFAULT_BIRTHDAY_WISH.id, en: en || DEFAULT_BIRTHDAY_WISH.en };
}

export function validateWish(w: BirthdayWish): string | null {
  if (w.id.trim().length < 5 || w.en.trim().length < 5) return 'Isi ucapan Bahasa Indonesia dan Inggris.';
  if (w.id.length > 300 || w.en.length > 300) return 'Ucapan maksimal 300 karakter.';
  return null;
}

/** Ucapan ulang tahun kantor ini; admin mengirim auth agar yang dibaca ucapan kantornya sendiri. */
export async function getBirthdayWish(auth?: AdminAuth): Promise<BirthdayWish> {
  const config = getSupabaseConfig();
  if (!config) return sanitize(readLocal<BirthdayWish | null>(LOCAL_KEY, null));
  try {
    const res = await supabaseFetch(config, 'rest/v1/portal_settings?key=eq.birthday_wish&select=value', {
      accessToken: auth?.isAdmin ? auth.accessToken : undefined
    });
    const rows = (await res.json()) as { value: Partial<BirthdayWish> }[];
    return sanitize(rows[0]?.value);
  } catch {
    return DEFAULT_BIRTHDAY_WISH;
  }
}

export async function saveBirthdayWish(wish: BirthdayWish, auth: AdminAuth): Promise<void> {
  if (!auth.isAdmin) throw new Error('Hanya admin yang dapat mengubah ucapan.');
  const problem = validateWish(wish);
  if (problem) throw new Error(problem);
  const value = { id: wish.id.trim(), en: wish.en.trim() };
  const config = getSupabaseConfig();
  if (!config) {
    writeLocal(LOCAL_KEY, value);
  } else {
    await supabaseFetch(config, 'rest/v1/portal_settings?on_conflict=office,key', {
      method: 'POST',
      accessToken: auth.accessToken,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ key: 'birthday_wish', value, updated_at: new Date().toISOString() })
    });
  }
  window.dispatchEvent(new Event(BIRTHDAY_WISH_CHANGED));
}

/* ------------------------------------------------ tampilan pengunjung */

/** Saklar tampilan beranda/pengunjung yang diatur super admin di menu Kantor. */
export interface DisplaySettings {
  /** Maskot "Si O" (pembuka chat Epigram melayang). */
  mascot: boolean;
  /** Kartu cuaca di jam beranda. */
  weather: boolean;
}

export const DEFAULT_DISPLAY: DisplaySettings = { mascot: false, weather: true };
export const DISPLAY_CHANGED = 'display-settings-changed';
const DISPLAY_LOCAL = 'portal-cibubur:display';

const cleanDisplay = (v: Partial<DisplaySettings> | null | undefined): DisplaySettings => ({
  mascot: typeof v?.mascot === 'boolean' ? v.mascot : DEFAULT_DISPLAY.mascot,
  weather: typeof v?.weather === 'boolean' ? v.weather : DEFAULT_DISPLAY.weather
});

export async function getDisplaySettings(): Promise<DisplaySettings> {
  const config = getSupabaseConfig();
  if (!config) return cleanDisplay(readLocal<DisplaySettings | null>(DISPLAY_LOCAL, null));
  try {
    const res = await supabaseFetch(config, 'rest/v1/portal_settings?key=eq.display&select=value');
    const rows = (await res.json()) as { value: Partial<DisplaySettings> }[];
    return cleanDisplay(rows[0]?.value);
  } catch {
    return DEFAULT_DISPLAY;
  }
}

export async function saveDisplaySettings(value: DisplaySettings, auth: AdminAuth): Promise<void> {
  if (!auth.isAdmin) throw new Error('Hanya admin yang dapat mengubah tampilan.');
  const config = getSupabaseConfig();
  if (!config) {
    writeLocal(DISPLAY_LOCAL, value);
  } else {
    const res = await supabaseFetch(config, 'rest/v1/portal_settings?on_conflict=office,key', {
      method: 'POST',
      accessToken: auth.accessToken,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ key: 'display', value, updated_at: new Date().toISOString() })
    });
    if (!res.ok) throw new Error('Pengaturan gagal disimpan.');
  }
  window.dispatchEvent(new Event(DISPLAY_CHANGED));
}

/* ------------------------------------------------ Bright Day: Admin In Charge */

const BRIGHT_DAY_ADMIN_KEY = 'bright_day_admin';
const BRIGHT_DAY_ADMIN_LOCAL = 'portal-cibubur:bright-day-admin';

/** Nama Admin In Charge tersimpan untuk kantor ini ('' bila belum pernah diisi). */
export async function getBrightDayAdmin(auth: AdminAuth): Promise<string> {
  const config = getSupabaseConfig();
  if (!config) return readLocal<string>(BRIGHT_DAY_ADMIN_LOCAL, '');
  try {
    const res = await supabaseFetch(config, `rest/v1/portal_settings?key=eq.${BRIGHT_DAY_ADMIN_KEY}&select=value`, { accessToken: auth.accessToken });
    const rows = (await res.json()) as { value: { name?: string } }[];
    return String(rows[0]?.value?.name ?? '').trim();
  } catch {
    return '';
  }
}

/** Simpan nama Admin In Charge kantor ini; dipakai otomatis di laporan Bright Day berikutnya. */
export async function saveBrightDayAdmin(name: string, auth: AdminAuth): Promise<void> {
  if (!auth.isAdmin) return;
  const value = name.trim().slice(0, 80);
  const config = getSupabaseConfig();
  if (!config) {
    writeLocal(BRIGHT_DAY_ADMIN_LOCAL, value);
    return;
  }
  await supabaseFetch(config, 'rest/v1/portal_settings?on_conflict=office,key', {
    method: 'POST',
    accessToken: auth.accessToken,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ key: BRIGHT_DAY_ADMIN_KEY, value: { name: value }, updated_at: new Date().toISOString() })
  });
}

/* ------------------------------------------------ Nota Medpro: jadwal pembayaran per kantor */

const MEDPRO_PAY_KEY = 'medpro_payday';
const MEDPRO_PAY_LOCAL = 'portal-cibubur:medpro-payday';

/** Jadwal pembayaran nota medpro kantor ini (mentah; dirapikan dengan normalizeSchedule). null = belum diatur. */
export async function getMedproSchedule(auth: AdminAuth): Promise<{ days?: number[]; weekendToFriday?: boolean } | null> {
  const config = getSupabaseConfig();
  if (!config) return readLocal<{ days?: number[]; weekendToFriday?: boolean } | null>(MEDPRO_PAY_LOCAL, null);
  try {
    const res = await supabaseFetch(config, `rest/v1/portal_settings?key=eq.${MEDPRO_PAY_KEY}&select=value`, { accessToken: auth.accessToken });
    const rows = (await res.json()) as { value: { days?: number[]; weekendToFriday?: boolean } }[];
    return rows[0]?.value ?? null;
  } catch {
    return null;
  }
}

export async function saveMedproSchedule(value: { days: number[]; weekendToFriday: boolean }, auth: AdminAuth): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) {
    writeLocal(MEDPRO_PAY_LOCAL, value);
    return;
  }
  await supabaseFetch(config, 'rest/v1/portal_settings?on_conflict=office,key', {
    method: 'POST',
    accessToken: auth.accessToken,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ key: MEDPRO_PAY_KEY, value, updated_at: new Date().toISOString() })
  });
}
