import type { NotaConfig, NotaJob } from './notaCalc';

/** Isian form Nota yang disimpan (cukup untuk membuka & mengirim ulang nota). */
export interface NotaDraft {
  tglRequest: string;
  namaAgent: string;
  kantor: string;
  pembayaran: string;
  rekening: string;
  estimasi: string;
  routeKm: number;
  jobs: NotaJob[];
  config: NotaConfig;
  waNumber: string;
}

export type NotaStatus = 'menunggu' | 'terkirim';

export interface SavedNota {
  id: string;
  order_id: number | null;
  data: NotaDraft;
  agent: string;
  total: number;
  distance_km: number;
  status: NotaStatus;
  created_by: string | null;
  created_at: string;
  sent_by: string | null;
  sent_at: string | null;
}

/** Nota terakhir per order (untuk KM & biaya di rekap order). */
export function latestNotaByOrder(notas: SavedNota[]): Map<number, SavedNota> {
  const map = new Map<number, SavedNota>();
  for (const n of notas) {
    if (n.order_id === null) continue;
    const prev = map.get(n.order_id);
    if (!prev || n.created_at > prev.created_at) map.set(n.order_id, n);
  }
  return map;
}
