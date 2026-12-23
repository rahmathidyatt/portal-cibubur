/** Kantor utama: satu-satunya kantor dengan halaman pengunjung & menu Ringkasan / Smart Messenger / Epigram. */
export const MAIN_OFFICE = 'cibubur';

export interface OfficeRef {
  id: string;
  name: string;
}

export interface OfficeInfo {
  /** Kantor yang sedang dipakai (super admin: kantor aktif pilihannya). */
  office: string;
  name: string;
  isSuper: boolean;
  /** Daftar kantor (hanya untuk super admin). */
  offices: OfficeRef[];
}

/** Grup menu yang dikosongkan untuk kantor selain kantor utama. */
const BRANCH_HIDDEN_GROUPS = new Set(['Ringkasan', 'Smart Messenger', 'Konten portal']);
/**
 * Pengecualian di grup tersembunyi yang tetap ada untuk kantor lain: data & pengingat per kantor,
 * Jingle (daftar lagu bersama, dikelola super admin), dan menu Smart Messenger (masih dalam pengembangan).
 */
const BRANCH_ALLOWED_ROUTES = new Set(['staf-ulang-tahun', 'staf-kantor', 'staf-kelola-staf', 'staf-jingle', 'staf-messenger-order', 'staf-nota']);

/** Menu yang di kantor lain baru berupa halaman "dalam pengembangan" (tanpa data kantor utama). */
const BRANCH_DEV_ROUTES = new Set(['staf-messenger-order', 'staf-nota']);

export function inDevelopmentFor(office: string, route: string): boolean {
  return office !== MAIN_OFFICE && BRANCH_DEV_ROUTES.has(route);
}

/** Boleh tidaknya sebuah menu admin tampil untuk kantor tertentu. */
export function menuAllowedFor(office: string, link: { group: string; route: string }): boolean {
  if (office === MAIN_OFFICE) return true;
  return !BRANCH_HIDDEN_GROUPS.has(link.group) || BRANCH_ALLOWED_ROUTES.has(link.route);
}

/** Awalan folder file untuk kantor selain kantor utama (file Cibubur tetap di folder utama). */
export function officePath(office: string, path: string): string {
  return office === MAIN_OFFICE ? path : `o/${office}/${path}`;
}
