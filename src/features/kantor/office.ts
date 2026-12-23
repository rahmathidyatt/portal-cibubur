/**
 * Denah Kantor (50 × 28 petak, 16 px per petak), port dari pratinjau yang disetujui.
 * Data murni tanpa DOM, supaya bisa dites.
 */
import type { KantorGroup } from './menus';

export const T = 16;

export type FloorType = 'wood' | 'tile' | 'lobby' | 'carpet' | 'green' | 'mat';
export type SpotArea = 'Pantry' | 'Lounge' | 'Toilet' | 'Wudhu' | 'Mushola';
export type Pose = 'stand' | 'lounge' | 'loungeBack' | 'hidden';
export type Dir = 'up' | 'down' | 'left' | 'right';

export interface OfficeObj {
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  menu?: string;
  idx?: number;
  si?: number;
  items?: string[];
  face?: 'up' | 'down';
  color?: string;
}
export interface Desk {
  idx: number;
  menu: string;
  x: number;
  y: number;
}
export interface Spot {
  id: number;
  area: SpotArea;
  x: number;
  y: number;
  dir: Dir;
  pose: Pose;
}
export interface OfficeMap {
  W: number;
  H: number;
  floor: (FloorType | null)[];
  wall: Uint8Array;
  block: Uint8Array;
  objs: OfficeObj[];
  mounts: OfficeObj[];
  bgs: OfficeObj[];
  desks: Desk[];
  spots: Spot[];
  rooms: { text: string; x: number; y: number; cls?: string; id?: string }[];
  zones: { group: KantorGroup; x: number; y: number; w: number; h: number; text: string }[];
  exit: [number, number];
}

const I = (m: OfficeMap, x: number, y: number) => y * m.W + x;

function newMap(W: number, H: number): OfficeMap {
  return {
    W,
    H,
    floor: new Array(W * H).fill(null),
    wall: new Uint8Array(W * H),
    block: new Uint8Array(W * H),
    objs: [],
    mounts: [],
    bgs: [],
    desks: [],
    spots: [],
    rooms: [],
    zones: [],
    exit: [0, 13]
  };
}
function fl(m: OfficeMap, x: number, y: number, w: number, h: number, type: FloorType) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m.floor[I(m, i, j)] = type;
}
function wh(m: OfficeMap, x: number, y: number, w: number, t = 1) {
  for (let i = x; i < x + w; i++) m.wall[I(m, i, y)] = t;
}
function wv(m: OfficeMap, x: number, y: number, h: number, t = 1) {
  for (let j = y; j < y + h; j++) m.wall[I(m, x, j)] = t;
}
function op(m: OfficeMap, x: number, y: number, floor?: FloorType) {
  m.wall[I(m, x, y)] = 0;
  if (floor) m.floor[I(m, x, y)] = floor;
}
function put(m: OfficeMap, type: string, x: number, y: number, w = 1, h = 1, o: Partial<OfficeObj> = {}, blocks = true) {
  const ob: OfficeObj = { type, x, y, w, h, ...o };
  m.objs.push(ob);
  if (blocks) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m.block[I(m, i, j)] = 1;
  return ob;
}
function mount(m: OfficeMap, type: string, x: number, y: number, w = 1) {
  m.mounts.push({ type, x, y, w, h: 1 });
}
function bg(m: OfficeMap, type: string, x: number, y: number, w = 1, h = 1) {
  m.bgs.push({ type, x, y, w, h });
}
function desk(m: OfficeMap, menu: string, x: number, y: number) {
  const idx = m.desks.length;
  m.desks.push({ idx, menu, x, y });
  put(m, 'desk', x, y, 3, 1, { menu, idx });
  m.objs.push({ type: 'chair', x, y: y - 1, w: 1, h: 1 }, { type: 'chair', x: x + 2, y: y - 1, w: 1, h: 1 });
  m.objs.push({ type: 'sidechair', x: x - 1, y, w: 1, h: 1, idx, si: 2 }, { type: 'sidechair', x: x + 3, y, w: 1, h: 1, idx, si: 3 });
}
function spot(m: OfficeMap, area: SpotArea, x: number, y: number, dir: Dir, pose: Pose = 'stand') {
  m.spots.push({ id: m.spots.length, area, x, y, dir, pose });
}
function room(m: OfficeMap, text: string, x: number, y: number, cls?: string, id?: string) {
  m.rooms.push({ text, x, y, cls, id });
}
function zone(m: OfficeMap, group: KantorGroup, x: number, y: number, w: number, h: number, text?: string) {
  m.zones.push({ group, x, y, w, h, text: text || group });
}

export function buildOffice(): OfficeMap {
  const m = newMap(50, 28);
  fl(m, 0, 0, 50, 28, 'wood');
  wh(m, 0, 0, 50);
  wh(m, 0, 1, 50);
  wh(m, 0, 27, 50);
  wv(m, 0, 0, 28);
  wv(m, 49, 0, 28);
  // koridor & pintu masuk
  fl(m, 1, 13, 48, 2, 'lobby');
  op(m, 0, 13, 'mat');
  op(m, 0, 14, 'mat');
  m.exit = [0, 13];
  // petak atas: Ringkasan | Operasional | Messenger
  wh(m, 1, 12, 48);
  wv(m, 11, 2, 11);
  wv(m, 37, 2, 11);
  op(m, 6, 12, 'wood');
  op(m, 24, 12, 'wood');
  op(m, 25, 12, 'wood');
  op(m, 43, 12, 'wood');
  // petak bawah: Konten | Finance | Pantry (+toilet) | Mushola
  wh(m, 1, 15, 48);
  wv(m, 16, 15, 12);
  wv(m, 27, 15, 12);
  wv(m, 43, 15, 12);
  op(m, 8, 15, 'wood');
  op(m, 21, 15, 'wood');
  op(m, 33, 15, 'tile');
  op(m, 34, 15, 'tile');
  op(m, 46, 15, 'tile');
  fl(m, 28, 16, 15, 11, 'tile');
  fl(m, 44, 16, 5, 2, 'tile');
  fl(m, 44, 18, 5, 9, 'green');
  wv(m, 38, 16, 5);
  wh(m, 38, 20, 5);
  op(m, 40, 20, 'tile');

  // Ringkasan
  zone(m, 'Ringkasan', 1, 2, 10, 10);
  desk(m, 'statistik', 2, 6);
  desk(m, 'analisis', 7, 6);
  desk(m, 'kantor', 2, 10);
  desk(m, 'kelola', 7, 10);
  mount(m, 'window', 2, 1);
  mount(m, 'window', 3, 1);
  mount(m, 'ac', 7, 1);
  put(m, 'cabinet', 8, 2);
  put(m, 'cabinet', 9, 2);
  put(m, 'plant', 10, 2);
  // Operasional
  zone(m, 'Operasional', 12, 2, 25, 10);
  mount(m, 'whiteboard', 13, 1, 6);
  mount(m, 'clock', 22, 1);
  mount(m, 'window', 25, 1);
  mount(m, 'window', 26, 1);
  mount(m, 'ac', 28, 1);
  mount(m, 'window', 31, 1);
  mount(m, 'window', 32, 1);
  room(m, 'Papan tulis', 17.6, 2.35, 'dark');
  (
    [
      ['bc', 13],
      ['floortime', 18],
      ['training', 23],
      ['medpro', 28],
      ['closing', 33]
    ] as const
  ).forEach(([id, x]) => desk(m, id, x, 6));
  (
    [
      ['wof', 13],
      ['brightday', 18],
      ['fotopa', 23],
      ['stiker', 28],
      ['surat', 33]
    ] as const
  ).forEach(([id, x]) => desk(m, id, x, 10));
  // Baris atas (di bawah jendela): menu Operasional yang lebih baru.
  (
    [
      ['disc', 18],
      ['flyer', 23],
      ['banner', 28]
    ] as const
  ).forEach(([id, x]) => desk(m, id, x, 3));
  put(m, 'printer', 33, 3);
  put(m, 'cabinet', 35, 3);
  put(m, 'plant', 36, 2);
  // Messenger
  zone(m, 'Smart Messenger', 38, 2, 11, 10);
  desk(m, 'messenger-order', 39, 6);
  desk(m, 'messenger', 44, 6);
  put(m, 'boxes', 48, 8);
  put(m, 'locker', 38, 10, 2, 1);
  put(m, 'boxes', 45, 10);
  put(m, 'plant', 48, 10);
  put(m, 'plant', 48, 2);
  mount(m, 'poster', 40, 1, 2);
  mount(m, 'window', 44, 1);
  mount(m, 'window', 45, 1);
  // Koridor
  mount(m, 'cork', 6, 12, 2);
  mount(m, 'logo', 16, 12, 2);
  mount(m, 'clock', 30, 12);
  mount(m, 'poster', 45, 12, 2);
  bg(m, 'doormat', 1, 13, 1, 2);
  room(m, 'Koridor', 11, 14);
  // Konten portal
  zone(m, 'Konten portal', 1, 16, 15, 6);
  desk(m, 'jingle', 2, 19);
  desk(m, 'ultah', 7, 19);
  desk(m, 'epigram', 12, 19);
  put(m, 'shelf', 15, 25);
  put(m, 'plant', 1, 26);
  put(m, 'plant', 8, 26);
  // Finance
  zone(m, 'Finance', 17, 16, 10, 9);
  desk(m, 'finance', 18, 19);
  desk(m, 'finance-kalkulator', 23, 19);
  desk(m, 'finance-kpr', 18, 23);
  put(m, 'cabinet', 25, 25);
  put(m, 'cabinet', 26, 25);
  put(m, 'plant', 17, 26);
  // Pantry & lounge
  put(m, 'counter', 28, 16, 4, 1, { items: ['coffee', 'kettle', 'sink', 'micro'] });
  put(m, 'dispenser', 35, 16);
  put(m, 'fridge', 36, 16);
  put(m, 'plant', 37, 16);
  put(m, 'bar', 29, 19, 4, 1);
  put(m, 'round', 35, 19);
  bg(m, 'rug', 28, 22, 15, 5);
  put(m, 'tvstand', 33, 22, 4, 1);
  put(m, 'sofa', 32, 25, 6, 1, { face: 'up', color: '#0f766e' });
  put(m, 'beanbag', 29, 24, 1, 1, { color: '#f59e0b' });
  put(m, 'beanbag', 40, 24, 1, 1, { color: '#ec4899' });
  put(m, 'plant', 42, 21);
  spot(m, 'Pantry', 29, 17, 'up');
  spot(m, 'Pantry', 35, 17, 'up');
  spot(m, 'Pantry', 30, 18, 'down');
  spot(m, 'Pantry', 32, 18, 'down');
  spot(m, 'Pantry', 30, 20, 'up');
  spot(m, 'Pantry', 32, 20, 'up');
  spot(m, 'Pantry', 34, 19, 'right');
  spot(m, 'Pantry', 36, 19, 'left');
  spot(m, 'Lounge', 29, 24, 'down', 'lounge');
  spot(m, 'Lounge', 40, 24, 'down', 'lounge');
  spot(m, 'Lounge', 33, 25, 'up', 'loungeBack');
  spot(m, 'Lounge', 35, 25, 'up', 'loungeBack');
  spot(m, 'Lounge', 37, 25, 'up', 'loungeBack');
  spot(m, 'Lounge', 38, 22, 'left');
  spot(m, 'Lounge', 30, 22, 'right');
  room(m, 'Pantry & Lounge', 35, 21.1);
  // Toilet di dalam pantry
  put(m, 'wastafel', 39, 16);
  mount(m, 'mirror', 39, 15);
  put(m, 'toilet', 42, 16);
  spot(m, 'Toilet', 40, 18, 'up', 'hidden');
  room(m, 'Toilet', 40.5, 19.1, '', 'toilet');
  // Mushola + tempat wudhu
  put(m, 'wudhu', 44, 16, 2, 1);
  put(m, 'shelf', 48, 16);
  spot(m, 'Wudhu', 44, 17, 'up');
  spot(m, 'Wudhu', 45, 17, 'up');
  (
    [
      [44, 19],
      [46, 19],
      [48, 19],
      [44, 22],
      [46, 22],
      [48, 22]
    ] as const
  ).forEach(([x, y]) => {
    bg(m, 'sajadah', x, y, 1, 2);
    spot(m, 'Mushola', x, y + 1, 'left');
  });
  room(m, 'Mushola', 46.5, 25.5);
  room(m, 'Wudhu', 47, 16.5);
  return m;
}

export const tileIndex = I;

export function isWalkable(m: OfficeMap, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < m.W && y < m.H && !!m.floor[I(m, x, y)] && !m.wall[I(m, x, y)] && !m.block[I(m, x, y)];
}

/** Jalur terpendek antar petak (BFS 4 arah). Petak tujuan boleh berupa kursi/benda. null = tidak ada jalan. */
export function findPath(m: OfficeMap, sx: number, sy: number, gx: number, gy: number): [number, number][] | null {
  const W = m.W;
  const prev = new Int32Array(W * m.H).fill(-2);
  const start = sy * W + sx;
  const goal = gy * W + gx;
  prev[start] = -1;
  const q = [start];
  let h = 0;
  while (h < q.length) {
    const c = q[h++];
    if (c === goal) break;
    const cx = c % W;
    const cy = (c / W) | 0;
    for (const [nx, ny] of [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1]
    ]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= m.H) continue;
      const ni = ny * W + nx;
      if (prev[ni] !== -2) continue;
      if (ni !== goal && !isWalkable(m, nx, ny)) continue;
      prev[ni] = c;
      q.push(ni);
    }
  }
  if (prev[goal] === -2) return null;
  const path: [number, number][] = [];
  for (let c = goal; c !== -1; c = prev[c]) path.push([c % W, (c / W) | 0]);
  return path.reverse();
}
