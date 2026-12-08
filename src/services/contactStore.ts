import { OFFICE_STAFF_CONTACTS, SUPPORT_CONTACTS } from '../data/cibuburData';
import type { AdminAuth } from './bookingStore';
import { getSupabaseConfig, randomId, supabaseFetch } from './supabaseClient';

/**
 * Kontak di beranda: Tim Inti (staf kantor, dengan foto) dan Contact Support.
 * Hanya super admin yang boleh menambah/mengedit/menghapus (dijaga juga oleh RLS).
 */
export type ContactKind = 'tim' | 'support';

export interface OfficeContact {
  id: string;
  kind: ContactKind;
  sort: number;
  /** Divisi (Tim Inti) atau nama tim (Contact Support). */
  title: string;
  titleEn: string;
  /** Nama staf (Tim Inti); kosong untuk Contact Support. */
  name: string;
  /** Cakupan layanan (Contact Support). */
  scope: string;
  scopeEn: string;
  phoneDisplay: string;
  whatsappNumber: string;
  defaultMessage: string;
  photoUrl: string | null;
}

export type ContactInput = Omit<OfficeContact, 'id' | 'sort' | 'whatsappNumber' | 'photoUrl'>;

const TITLE_EN: Record<string, string> = { OPERASIONAL: 'OPERATIONS', FINANCE: 'FINANCE', MESSENGER: 'MESSENGER' };
const SUPPORT_EN: Record<string, [string, string]> = {
  'support-hrd': ['HR', 'Employment'],
  'support-ops': ['Operations Team', 'Agency, Banners, Listings & Merchandise'],
  'support-finance': ['Finance Team', 'Booking Fee (UTJ), Commission & MOU'],
  'support-care': ['Brighton Care', 'Complaints, Feedback & Suggestions']
};

export const DEFAULT_CONTACTS: OfficeContact[] = [
  ...OFFICE_STAFF_CONTACTS.map((c, i) => ({
    id: c.id,
    kind: 'tim' as const,
    sort: i + 1,
    title: c.division,
    titleEn: TITLE_EN[c.division] ?? c.division,
    name: c.staffName,
    scope: '',
    scopeEn: '',
    phoneDisplay: c.phoneDisplay,
    whatsappNumber: c.whatsappNumber,
    defaultMessage: c.defaultMessage,
    photoUrl: null
  })),
  ...SUPPORT_CONTACTS.map((c, i) => ({
    id: c.id,
    kind: 'support' as const,
    sort: i + 1,
    title: c.team,
    titleEn: SUPPORT_EN[c.id]?.[0] ?? c.team,
    name: '',
    scope: c.scope,
    scopeEn: SUPPORT_EN[c.id]?.[1] ?? c.scope,
    phoneDisplay: c.phoneDisplay,
    whatsappNumber: c.whatsappNumber,
    defaultMessage: c.defaultMessage,
    photoUrl: null
  }))
];

/** "0812-3456 789" / "+62 812…" / "62812…" → "62812…". null bila bukan nomor HP Indonesia yang wajar. */
export function waNumberOf(phone: string): string | null {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  return /^62\d{8,13}$/.test(d) ? d : null;
}

export function validateContact(c: ContactInput): string | null {
  if (c.title.trim().length < 2 || c.title.trim().length > 60) return c.kind === 'tim' ? 'Isi divisi, mis. OPERASIONAL.' : 'Isi nama tim, mis. Tim Finance.';
  if (c.kind === 'tim' && (c.name.trim().length < 2 || c.name.trim().length > 80)) return 'Isi nama staf.';
  if (c.kind === 'support' && (c.scope.trim().length < 2 || c.scope.trim().length > 120)) return 'Isi cakupan layanan.';
  if (!waNumberOf(c.phoneDisplay)) return 'Nomor WhatsApp tidak valid, mis. 0812-3456-7890.';
  if (c.defaultMessage.trim().length > 400) return 'Pesan pembuka maksimal 400 karakter.';
  if (c.titleEn.length > 60 || c.scopeEn.length > 120) return 'Teks bahasa Inggris terlalu panjang.';
  return null;
}

const LOCAL_KEY = 'portal-cibubur:office-contacts';

interface Row {
  id: string;
  kind: ContactKind;
  sort: number;
  title: string;
  title_en: string;
  name: string;
  scope: string;
  scope_en: string;
  phone_display: string;
  whatsapp_number: string;
  default_message: string;
  photo_url: string | null;
}

const fromRow = (r: Row): OfficeContact => ({
  id: r.id,
  kind: r.kind,
  sort: r.sort,
  title: r.title,
  titleEn: r.title_en,
  name: r.name,
  scope: r.scope,
  scopeEn: r.scope_en,
  phoneDisplay: r.phone_display,
  whatsappNumber: r.whatsapp_number,
  defaultMessage: r.default_message,
  photoUrl: r.photo_url
});

function readLocal(): OfficeContact[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? 'null') as OfficeContact[] | null;
    return Array.isArray(v) ? v : DEFAULT_CONTACTS;
  } catch {
    return DEFAULT_CONTACTS;
  }
}
function writeLocal(list: OfficeContact[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch {
    throw new Error('Penyimpanan browser penuh.');
  }
}

export const sortContacts = (list: OfficeContact[]) => [...list].sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title));

export async function listContacts(): Promise<OfficeContact[]> {
  const config = getSupabaseConfig();
  if (!config) return sortContacts(readLocal());
  const res = await supabaseFetch(
    config,
    'rest/v1/office_contacts?select=id,kind,sort,title,title_en,name,scope,scope_en,phone_display,whatsapp_number,default_message,photo_url'
  );
  return sortContacts(((await res.json()) as Row[]).map(fromRow));
}

function clean(c: ContactInput) {
  return {
    kind: c.kind,
    title: c.title.trim(),
    title_en: c.titleEn.trim() || c.title.trim(),
    name: c.kind === 'tim' ? c.name.trim() : '',
    scope: c.kind === 'support' ? c.scope.trim() : '',
    scope_en: c.kind === 'support' ? c.scopeEn.trim() || c.scope.trim() : '',
    phone_display: c.phoneDisplay.trim(),
    whatsapp_number: waNumberOf(c.phoneDisplay)!,
    default_message: c.defaultMessage.trim()
  };
}

const guard = (auth: AdminAuth, superAdmin: boolean) => {
  if (!auth.isAdmin || !superAdmin) throw new Error('Hanya super admin yang dapat mengubah kontak.');
};

/** Tambah (id null) atau ubah kontak. */
export async function saveContact(id: string | null, input: ContactInput, all: OfficeContact[], auth: AdminAuth, superAdmin: boolean): Promise<void> {
  guard(auth, superAdmin);
  const row = clean(input);
  const config = getSupabaseConfig();
  const nextSort = Math.max(0, ...all.filter((c) => c.kind === input.kind).map((c) => c.sort)) + 1;
  if (!config) {
    const list = readLocal();
    if (id) return writeLocal(list.map((c) => (c.id === id ? fromRow({ ...row, id, sort: c.sort, photo_url: c.photoUrl }) : c)));
    return writeLocal([...list, fromRow({ ...row, id: randomId(), sort: nextSort, photo_url: null })]);
  }
  if (id) {
    await supabaseFetch(config, `rest/v1/office_contacts?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      accessToken: auth.accessToken,
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(row)
    });
  } else {
    await supabaseFetch(config, 'rest/v1/office_contacts', {
      method: 'POST',
      accessToken: auth.accessToken,
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ ...row, sort: nextSort })
    });
  }
}

export async function deleteContact(id: string, auth: AdminAuth, superAdmin: boolean): Promise<void> {
  guard(auth, superAdmin);
  const config = getSupabaseConfig();
  if (!config) return writeLocal(readLocal().filter((c) => c.id !== id));
  await supabaseFetch(config, `rest/v1/office_contacts?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', accessToken: auth.accessToken });
}

/** Ganti (data URL) atau hapus (null) foto staf. */
export async function setContactPhoto(id: string, photoUrl: string | null, auth: AdminAuth, superAdmin: boolean): Promise<void> {
  guard(auth, superAdmin);
  const config = getSupabaseConfig();
  if (!config) return writeLocal(readLocal().map((c) => (c.id === id ? { ...c, photoUrl } : c)));
  await supabaseFetch(config, `rest/v1/office_contacts?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    accessToken: auth.accessToken,
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ photo_url: photoUrl })
  });
}

/** Potong jadi persegi (portret: condong ke atas agar wajah tidak terpotong) 400×400 dan simpan sebagai data URL WebP (cadangan JPEG). */
export async function photoToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('File harus berupa gambar.');
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = 400;
  c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) * 0.2, side, side, 0, 0, 400, 400);
  const webp = c.toDataURL('image/webp', 0.82);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.85);
}
