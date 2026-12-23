/** Isi stiker nama (desain alat branding Brighton, 55 × 25 mm). */
export interface StikerData {
  name: string;
  phone: string;
  /** Alamat web agen, mis. brighton.co.id/namaagen */
  link: string;
  /** Nama bisnis unit tanpa "Brighton", mis. Champion */
  unit: string;
}

/** "BRIGITA (BRIG)" → "BRIGITA": nama di stiker tanpa kode agen, huruf kapital. */
export function stikerName(profileName: string): string {
  return profileName
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/** "081234567 890" / "6281234567890" → "0812 3456 7890" (kelompok 4-4-sisa). */
export function stikerPhone(raw: string): string {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('62')) d = `0${d.slice(2)}`;
  if (d.length < 8) return raw.trim();
  return [d.slice(0, 4), d.slice(4, 8), d.slice(8)].filter(Boolean).join(' ');
}

/** Nama file: stiker_BRIGITA.png */
export const stikerFileName = (name: string) => `stiker_${(name.trim() || 'agen').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')}.png`;
