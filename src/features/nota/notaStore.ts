import { useEffect, useState } from 'react';
import type { AdminAuth } from '../../services/bookingStore';
import { useAdmin } from '../../hooks/useAdmin';
import { getSupabaseConfig, readLocal, supabaseFetch, writeLocal } from '../../services/supabaseClient';
import type { NotaDraft, NotaStatus, SavedNota } from './notaModel';

export type { NotaDraft, NotaStatus, SavedNota } from './notaModel';
export { latestNotaByOrder } from './notaModel';

export interface NotaInput {
  id?: string | null;
  orderId: number | null;
  draft: NotaDraft;
  total: number;
  distanceKm: number;
  status: NotaStatus;
}

const LOCAL_KEY = 'portal-cibubur:demo-notas';
const CHANGED = 'messenger-notas-changed';
const COLUMNS = 'id,order_id,data,agent,total,distance_km,status,created_by,created_at,sent_by,sent_at';

export async function listNotas(auth: AdminAuth): Promise<SavedNota[]> {
  const config = getSupabaseConfig();
  if (!config) return readLocal<SavedNota[]>(LOCAL_KEY, []);
  const res = await supabaseFetch(config, `rest/v1/messenger_notas?select=${COLUMNS}&order=created_at.desc&limit=5000`, {
    accessToken: auth.accessToken
  });
  return (await res.json()) as SavedNota[];
}

/** Simpan nota baru atau perbarui nota yang sudah ada (mis. menunggu → terkirim). Mengembalikan id. */
export async function saveNota(input: NotaInput, email: string, auth: AdminAuth): Promise<string> {
  const sent = input.status === 'terkirim';
  const row = {
    order_id: input.orderId,
    data: input.draft,
    agent: input.draft.namaAgent.trim(),
    total: Math.round(input.total),
    distance_km: input.distanceKm,
    status: input.status,
    ...(sent ? { sent_by: email, sent_at: new Date().toISOString() } : {})
  };
  const config = getSupabaseConfig();
  let id = input.id ?? null;
  if (!config) {
    const list = readLocal<SavedNota[]>(LOCAL_KEY, []);
    if (id && list.some((n) => n.id === id)) {
      writeLocal(LOCAL_KEY, list.map((n) => (n.id === id ? { ...n, ...row } : n)));
    } else {
      id = crypto.randomUUID();
      const base = { sent_by: null, sent_at: null };
      writeLocal(LOCAL_KEY, [{ ...base, ...row, id, created_by: email, created_at: new Date().toISOString() }, ...list]);
    }
  } else if (id) {
    await supabaseFetch(config, `rest/v1/messenger_notas?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      accessToken: auth.accessToken,
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(row)
    });
  } else {
    const res = await supabaseFetch(config, 'rest/v1/messenger_notas?select=id', {
      method: 'POST',
      accessToken: auth.accessToken,
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(row)
    });
    id = ((await res.json()) as { id: string }[])[0].id;
  }
  window.dispatchEvent(new Event(CHANGED));
  return id!;
}

/** Seluruh nota tersimpan; dimuat ulang setiap ada nota yang disimpan. */
export function useNotas(): SavedNota[] | null {
  const { auth } = useAdmin();
  const [list, setList] = useState<SavedNota[] | null>(null);
  useEffect(() => {
    if (!auth.isAdmin) return;
    let alive = true;
    const load = () =>
      void listNotas(auth)
        .then((v) => alive && setList(v))
        .catch(() => alive && setList((cur) => cur ?? []));
    load();
    window.addEventListener(CHANGED, load);
    const timer = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.removeEventListener(CHANGED, load);
      window.clearInterval(timer);
    };
  }, [auth]);
  return list;
}
