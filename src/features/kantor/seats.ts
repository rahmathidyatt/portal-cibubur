/**
 * Kursi meja: 0–1 di belakang meja (selalu ada), 2–3 kursi tambahan di ujung kiri/kanan yang baru
 * dipakai bila kursi utama semua meja menu itu penuh. Maksimal 4 orang per meja.
 */
import { T, type Desk, type Dir, type OfficeMap } from './office';

/** key "idxMeja:nomorKursi" → id orang. */
export type SeatOcc = Map<string, string>;

export const seatKey = (deskIdx: number, si: number) => `${deskIdx}:${si}`;

export interface SeatPos {
  tx: number;
  ty: number;
  x: number;
  b: number;
  mode: 'sit' | 'sitSide';
  dir: Dir;
}

export function seatPos(d: Desk, si: number): SeatPos {
  if (si < 2) return { tx: d.x + si * 2, ty: d.y - 1, x: (d.x + si * 2) * T + 8, b: d.y * T + 1, mode: 'sit', dir: 'down' };
  if (si === 2) return { tx: d.x - 1, ty: d.y, x: (d.x - 1) * T + 9, b: d.y * T + 13, mode: 'sitSide', dir: 'right' };
  return { tx: d.x + 3, ty: d.y, x: (d.x + 3) * T + 7, b: d.y * T + 13, mode: 'sitSide', dir: 'left' };
}

/** Kursi kosong untuk menu: kursi utama dulu; kursi tambahan hanya di meja yang kursi utamanya penuh. */
export function freeSeats(m: OfficeMap, occ: SeatOcc, menuId: string): [Desk, number][] {
  const main: [Desk, number][] = [];
  const extra: [Desk, number][] = [];
  for (const d of m.desks) {
    if (d.menu !== menuId) continue;
    const top = [0, 1].filter((si) => !occ.has(seatKey(d.idx, si)));
    top.forEach((si) => main.push([d, si]));
    if (!top.length) [2, 3].filter((si) => !occ.has(seatKey(d.idx, si))).forEach((si) => extra.push([d, si]));
  }
  return main.length ? main : extra;
}

/** Kursi utama yang baru kosong: siapa di kursi tambahan meja yang sama yang pindah ke situ. */
export function promotionFor(occ: SeatOcc, freedKey: string): string | null {
  const [di, si] = freedKey.split(':').map(Number);
  if (si > 1 || occ.has(freedKey)) return null;
  return occ.get(seatKey(di, 2)) ?? occ.get(seatKey(di, 3)) ?? null;
}

/** Tempat berdiri di depan meja (orang ke-5 dan seterusnya). */
export function standNear(d: Desk): { tx: number; ty: number } {
  return { tx: d.x + 1, ty: d.y + 1 };
}
