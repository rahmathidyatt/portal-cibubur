import { officeFilePath } from '../features/office/officeStore';
import type { AdminAuth } from './bookingStore';
import { getSupabaseConfig, readLocal, supabaseFetch, writeLocal, type SupabaseConfig } from './supabaseClient';

/** Foto agen untuk kartu BC ulang tahun (khusus admin). File: <KODE>.jpg di bucket privat. */
export interface BirthdayPhotoStore {
  listCodes(auth: AdminAuth): Promise<string[]>;
  upload(code: string, jpeg: Blob, auth: AdminAuth): Promise<void>;
  get(code: string, auth: AdminAuth): Promise<Blob>;
  remove(codes: string[], auth: AdminAuth): Promise<void>;
}

const BUCKET = 'birthday-photos';
const KEY = 'portal-cibubur:birthday-photos';

function requireAdmin(auth: AdminAuth): void {
  if (!auth.isAdmin) throw new Error('Hanya admin yang dapat mengelola foto ulang tahun.');
}

/** Kantor lain disimpan di folder "o/<kode kantor>/" (foto Cibubur tetap di folder utama). */
const fileOf = (code: string) => officeFilePath(`${code.toUpperCase()}.jpg`);

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Foto tidak dapat dibaca.'));
    r.readAsDataURL(blob);
  });
}

/** Mode tanpa Supabase (pratinjau/demo): disimpan di perangkat. */
function createLocalStore(): BirthdayPhotoStore {
  const all = () => readLocal<Record<string, string>>(KEY, {});
  return {
    async listCodes(auth) {
      requireAdmin(auth);
      return Object.keys(all());
    },
    async upload(code, jpeg, auth) {
      requireAdmin(auth);
      writeLocal(KEY, { ...all(), [code.toUpperCase()]: await blobToDataUrl(jpeg) });
    },
    async get(code, auth) {
      requireAdmin(auth);
      const url = all()[code.toUpperCase()];
      if (!url) throw new Error('Foto belum diunggah.');
      return (await fetch(url)).blob();
    },
    async remove(codes, auth) {
      requireAdmin(auth);
      const next = all();
      for (const c of codes) delete next[c.toUpperCase()];
      writeLocal(KEY, next);
    }
  };
}

function createSupabaseStore(config: SupabaseConfig): BirthdayPhotoStore {
  return {
    async listCodes(auth) {
      requireAdmin(auth);
      const res = await supabaseFetch(config, `storage/v1/object/list/${BUCKET}`, {
        method: 'POST',
        accessToken: auth.accessToken,
        body: JSON.stringify({ prefix: officeFilePath(''), limit: 1000, sortBy: { column: 'name', order: 'asc' } })
      });
      const rows = (await res.json()) as { name: string }[];
      return rows.map((r) => r.name).filter((n) => n.endsWith('.jpg')).map((n) => n.replace(/\.jpg$/, ''));
    },
    async upload(code, jpeg, auth) {
      requireAdmin(auth);
      await supabaseFetch(config, `storage/v1/object/${BUCKET}/${fileOf(code)}`, {
        method: 'POST',
        accessToken: auth.accessToken,
        headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' },
        body: jpeg
      });
    },
    async get(code, auth) {
      requireAdmin(auth);
      const res = await supabaseFetch(config, `storage/v1/object/authenticated/${BUCKET}/${fileOf(code)}`, {
        accessToken: auth.accessToken
      });
      return res.blob();
    },
    async remove(codes, auth) {
      requireAdmin(auth);
      if (!codes.length) return;
      await supabaseFetch(config, `storage/v1/object/${BUCKET}`, {
        method: 'DELETE',
        accessToken: auth.accessToken,
        body: JSON.stringify({ prefixes: codes.map(fileOf) })
      });
    }
  };
}

let cached: BirthdayPhotoStore | null = null;

export function getBirthdayPhotoStore(): BirthdayPhotoStore {
  if (!cached) {
    const config = getSupabaseConfig();
    cached = config ? createSupabaseStore(config) : createLocalStore();
  }
  return cached;
}
