import { useEffect, useState } from 'react';
import type { AdminAuth } from '../../services/bookingStore';
import { useAdmin } from '../../hooks/useAdmin';
import { getSupabaseConfig, readLocal, supabaseFetch, writeLocal } from '../../services/supabaseClient';
import type { MessengerOrder, OrderStatus } from './orders';

const LOCAL_KEY = 'portal-cibubur:demo-orders';
const COLUMNS = 'id,submitted_at,email,agent,unit,work_date,address,task,task_other,owner_confirmed,status,status_by,status_at';
/** Order lama yang ditampilkan (hari). Yang belum/proses selalu tampil. */
export const DONE_DAYS = 60;

/** Contoh order untuk mode demo (data rekaan). */
function demoOrders(): MessengerOrder[] {
  const day = (offset: number) => {
    const d = new Date(Date.now() + 7 * 3600_000 + offset * 86_400_000);
    return d.toISOString().slice(0, 10);
  };
  const base = { email: null, task_other: null, owner_confirmed: 'YA', status_by: null, status_at: null };
  return [
    { ...base, id: 4, submitted_at: new Date(Date.now() - 20 * 60_000).toISOString(), agent: 'Andi (ABCD)', unit: 'WARRIOR', work_date: day(0), address: 'Legenda Wisata Cluster Acropolis Blok A1 No. 5', task: 'Pasang banner', status: 'belum' },
    { ...base, id: 3, submitted_at: new Date(Date.now() - 3 * 3600_000).toISOString(), agent: 'Sinta (EFGH)', unit: 'CHAMPION', work_date: day(1), address: 'Kota Wisata Cluster Sevilla D3 No. 12', task: 'Pasang banner, Lainnya :', task_other: 'Ambil banner lama', status: 'belum' },
    { ...base, id: 2, submitted_at: new Date(Date.now() - 26 * 3600_000).toISOString(), agent: 'Budi (IJKL)', unit: 'PRIORITY', work_date: day(0), address: 'Citra Gran Cibubur Blok R5 No. 8', task: 'Mengambil/mengirim dokumen/barang transaksi PA', status: 'proses', status_by: 'admin@demo.local', status_at: new Date(Date.now() - 2 * 3600_000).toISOString() },
    { ...base, id: 1, submitted_at: new Date(Date.now() - 3 * 86_400_000).toISOString(), agent: 'Rina (MNOP)', unit: 'MAX', work_date: day(-2), address: 'Raffles Hills Blok K No. 3', task: 'Pasang banner', status: 'selesai', status_by: 'admin@demo.local', status_at: new Date(Date.now() - 2 * 86_400_000).toISOString() }
  ];
}

function localOrders(): MessengerOrder[] {
  const list = readLocal<MessengerOrder[] | null>(LOCAL_KEY, null);
  if (Array.isArray(list)) return list;
  const seed = demoOrders();
  writeLocal(LOCAL_KEY, seed);
  return seed;
}

export async function listOrders(auth: AdminAuth): Promise<MessengerOrder[]> {
  const config = getSupabaseConfig();
  if (!config) return localOrders();
  const since = new Date(Date.now() - DONE_DAYS * 86_400_000).toISOString();
  const filter = `or=(status.neq.selesai,submitted_at.gte.${encodeURIComponent(since)})`;
  const res = await supabaseFetch(config, `rest/v1/messenger_orders?select=${COLUMNS}&${filter}&order=submitted_at.desc&limit=500`, {
    accessToken: auth.accessToken
  });
  return (await res.json()) as MessengerOrder[];
}

export async function setOrderStatus(id: number, status: OrderStatus, email: string, auth: AdminAuth): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) {
    writeLocal(
      LOCAL_KEY,
      localOrders().map((o) => (o.id === id ? { ...o, status, status_by: email, status_at: new Date().toISOString() } : o))
    );
    return;
  }
  await supabaseFetch(config, 'rest/v1/rpc/set_messenger_order_status', {
    method: 'POST',
    accessToken: auth.accessToken,
    body: JSON.stringify({ p_id: id, p_status: status })
  });
}

const POLL_MS = 30_000;
type Listener = (list: MessengerOrder[]) => void;
const listeners = new Set<Listener>();
let current: MessengerOrder[] | null = null;
let timer: number | null = null;
let lastAuth: AdminAuth | null = null;

async function refresh(): Promise<void> {
  if (!lastAuth?.isAdmin) return;
  try {
    current = await listOrders(lastAuth);
    listeners.forEach((l) => l(current!));
  } catch {
    /* dicoba lagi pada putaran berikutnya */
  }
}

/** Muat ulang segera (mis. setelah status diubah). */
export const refreshOrders = () => refresh();

/**
 * Daftar order bersama (dipakai angka merah di menu & halaman Nota SM).
 * Diperbarui tiap 30 detik dan saat tab kembali aktif.
 */
export function useOrders(): MessengerOrder[] | null {
  const { auth } = useAdmin();
  const [list, setList] = useState<MessengerOrder[] | null>(current);
  useEffect(() => {
    if (!auth.isAdmin) return;
    lastAuth = auth;
    listeners.add(setList);
    if (current) setList(current);
    if (timer === null) {
      void refresh();
      timer = window.setInterval(() => void refresh(), POLL_MS);
      document.addEventListener('visibilitychange', onVisible);
    }
    return () => {
      listeners.delete(setList);
      if (!listeners.size && timer !== null) {
        window.clearInterval(timer);
        timer = null;
        document.removeEventListener('visibilitychange', onVisible);
      }
    };
  }, [auth]);
  return list;
}

function onVisible() {
  if (!document.hidden) void refresh();
}
