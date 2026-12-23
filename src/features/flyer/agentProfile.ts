import { getSupabaseConfig } from '../../services/supabaseClient';
import type { AdminAuth } from '../../services/bookingStore';

/** Data dari halaman profil agen brighton.co.id (lewat edge function `profil-agen`). */
export interface AgentProfile {
  name: string;
  code: string;
  position: string;
  phone: string;
  officeName: string;
  officeAlias: string;
  area: string;
  /** Data URL gambar (null bila tidak tersedia). */
  photo: string | null;
  qr: string | null;
}

/** Link profil yang sah: brighton.co.id/<slug>. */
export function isAgentLink(raw: string): boolean {
  try {
    const u = new URL(raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`);
    return /^(www\.)?brighton\.co\.id$/i.test(u.hostname) && /^\/[a-z0-9][a-z0-9-]{1,80}\/?$/i.test(u.pathname);
  } catch {
    return false;
  }
}

/** "Brighton Warrior" → "Warrior". */
export const unitOf = (alias: string) => alias.replace(/^Brighton\s+/i, '').trim();

/** "Cibubur - Bogor" → "Cibubur, Bogor" (atau pemisah lain). */
export const areaOf = (area: string, sep = ', ') =>
  area
    .split(/\s*-\s*/)
    .filter(Boolean)
    .join(sep);

/** "Cibubur - Bogor" → "Bogor": hanya kota (bagian terakhir), agar tidak dobel (Cibubur juga Bogor). */
export const cityOf = (area: string) => area.split(/\s*-\s*/).filter(Boolean).pop()?.trim() ?? '';

const ERRORS: Record<string, string> = {
  link: 'Link harus berupa halaman profil agen, mis. https://www.brighton.co.id/namaagen',
  not_found: 'Profil agen tidak ditemukan di brighton.co.id.',
  unreachable: 'Situs brighton.co.id sedang tidak bisa dibuka. Coba lagi sebentar.',
  forbidden: 'Fitur ini khusus admin. Silakan login ulang.'
};

export async function fetchAgentProfile(url: string, auth: AdminAuth): Promise<AgentProfile> {
  if (!isAgentLink(url)) throw new Error(ERRORS.link);
  const config = getSupabaseConfig();
  if (!config) throw new Error('Isi otomatis butuh koneksi ke server portal.');
  const res = await fetch(`${config.url}/functions/v1/profil-agen`, {
    method: 'POST',
    headers: { apikey: config.anonKey, Authorization: `Bearer ${auth.accessToken ?? config.anonKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: url.trim() })
  }).catch(() => null);
  if (!res) throw new Error('Tidak ada koneksi internet.');
  const data = (await res.json().catch(() => ({}))) as AgentProfile & { error?: string };
  if (!res.ok) throw new Error(ERRORS[data.error ?? ''] ?? 'Gagal membaca profil agen. Coba lagi.');
  return data;
}

/** Data URL → gambar siap pakai di kanvas. */
export async function dataUrlToImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
