/** Catatan menu yang dikerjakan admin di luar jam kerja (logika murni, dipakai mode demo & tes). */
import { MENU_BY_ID, deskForRoute } from './menus';
import { localDate, localMinutes, outsideWorkHours, type Zona } from './time';

export interface ActivityRow {
  id: number;
  email: string;
  menu: string;
  tz: Zona;
  started_at: string;
  ended_at: string;
}

/** Jeda heartbeat terlama agar dua catatan dianggap satu sesi. */
export const MERGE_GAP_MS = 2 * 60_000;
/** Catatan disimpan 3 bulan. */
export const KEEP_DAYS = 90;

/**
 * Tambahkan satu heartbeat ke daftar catatan (urut lama → baru).
 * Hanya dicatat di luar jam kerja. Menu sama & jeda ≤ 2 menit → sesi diperpanjang, selain itu sesi baru.
 */
export function addBeat(rows: ActivityRow[], email: string, menu: string, tz: Zona, nowMs: number): ActivityRow[] {
  if (!outsideWorkHours(localMinutes(nowMs, tz))) return rows;
  const keepFrom = nowMs - KEEP_DAYS * 86_400_000;
  const kept = rows.filter((r) => Date.parse(r.started_at) >= keepFrom);
  const now = new Date(nowMs).toISOString();
  const mine = kept.filter((r) => r.email === email);
  const last = mine[mine.length - 1];
  if (last && last.menu === menu && nowMs - Date.parse(last.ended_at) <= MERGE_GAP_MS) {
    return kept.map((r) => (r === last ? { ...r, ended_at: now } : r));
  }
  const id = kept.reduce((n, r) => Math.max(n, r.id), 0) + 1;
  return [...kept, { id, email, menu, tz, started_at: now, ended_at: now }];
}

/** Kelompokkan per tanggal lokal (terbaru dulu). */
export function groupByDate(rows: ActivityRow[]): { date: string; rows: ActivityRow[] }[] {
  const sorted = [...rows].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const out: { date: string; rows: ActivityRow[] }[] = [];
  for (const r of sorted) {
    const date = localDate(Date.parse(r.started_at), r.tz);
    const g = out[out.length - 1];
    if (g && g.date === date) g.rows.push(r);
    else out.push({ date, rows: [r] });
  }
  return out;
}

/** Lama sesi dalam menit (dibulatkan, minimal 1). */
export const durationMin = (r: Pick<ActivityRow, 'started_at' | 'ended_at'>): number =>
  Math.max(1, Math.round((Date.parse(r.ended_at) - Date.parse(r.started_at)) / 60_000));

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} j${m ? ` ${m} mnt` : ''}` : `${m} mnt`;
}

/** Menu yang dicatat untuk satu route admin. Kantor & Kelola staf punya nama sendiri. */
export function activityMenuOf(route: string): string {
  if (route === 'staf-kantor') return 'kantor';
  if (route === 'staf-kelola-staf') return 'kelola-staf';
  if (route === 'staf-surat-layanan') return 'surat-layanan';
  if (route === 'staf-flyer') return 'flyer-agen';
  if (route === 'staf-laporan-banner') return 'laporan-banner';
  if (route === 'staf-banner-unit') return 'banner-unit';
  return deskForRoute(route) ?? 'statistik';
}

const EXTRA_LABEL: Record<string, string> = { kantor: 'Kantor', 'kelola-staf': 'Kelola staf', 'surat-layanan': 'Surat Layanan', 'flyer-agen': 'Flyer Agen', 'laporan-banner': 'Banner', 'banner-unit': 'Banner Unit' };
export const activityLabel = (menu: string): string => MENU_BY_ID[menu]?.short ?? EXTRA_LABEL[menu] ?? menu;
