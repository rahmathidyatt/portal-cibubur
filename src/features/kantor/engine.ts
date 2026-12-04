/**
 * Mesin gerak avatar Kantor (tanpa DOM). Setiap orang punya "tujuan" yang dihitung dari kehadiran
 * (aktif/idle/offline), jam lokal, dan jadwal sholat; avatar lalu berjalan ke sana lewat jalur BFS.
 */
import { MENU_BY_ID, deskForRoute } from './menus';
import { T, findPath, type Dir, type OfficeMap, type Spot, type SpotArea } from './office';
import { activityOf, displayNameOf, hashOf, type Activity, type PresenceRow } from './presence';
import { freeSeats, promotionFor, seatKey, seatPos, standNear, type SeatOcc } from './seats';
import { FALLBACK_PRAYER, localDate, localMinutes, phaseAt, type Phase, type PrayerTimes, type Zona } from './time';

export type Mode = 'off' | 'walk' | 'stand' | 'sit' | 'sitSide' | 'lounge' | 'loungeBack' | 'hidden';

export interface Look {
  style: 'pendek' | 'panjang' | 'hijab';
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  hijab?: string;
}

export type Where =
  | { kind: 'desk'; menu: string; standing?: boolean }
  | { kind: 'spot'; area: SpotArea }
  | { kind: 'leaving' }
  | { kind: 'off' };

export type Intent =
  | { kind: 'away' }
  | { kind: 'desk'; menu: string }
  | { kind: 'area'; areas: SpotArea[]; label: 'pantry' | 'lounge' }
  | { kind: 'toilet' }
  | { kind: 'pray'; prayer: 'dzuhur' | 'ashar'; key: string };

export interface Person {
  id: string;
  name: string;
  city: string;
  tz: Zona;
  sholat: boolean;
  look: Look;
  route: string | null;
  activity: Activity;
  idleSince: string | null;
  me: boolean;
  // gerak
  mode: Mode;
  tx: number;
  ty: number;
  px: number;
  pb: number;
  dir: Dir;
  path: [number, number][];
  final: { x: number; b: number } | null;
  onArrive: (() => void) | null;
  seat: string | null;
  spot: Spot | null;
  where: Where | null;
  intentKey: string | null;
  lastMenu: string | null;
  seed: number;
  cup: boolean;
  prayStage: 'wudhu' | 'sholat' | null;
  stageUntil: number;
  prayed: string | null;
}

const SKINS = ['#e8b48c', '#f0c29c', '#e5b08a', '#c98d63', '#f1c6a4', '#b9805a', '#d9a07a', '#efc09d', '#c4875e', '#f3cdb0'];
const HAIRS = ['#1f1a17', '#2b211c', '#151210', '#3b2416', '#191512', '#2a2420'];
const PANTS = ['#334155', '#1f2937', '#475569', '#1e293b'];
export const SHIRT_COLORS = ['#F5B800', '#2563eb', '#16a34a', '#ef4444', '#0f766e', '#7c3aed', '#f97316', '#0ea5e9', '#be123c', '#475569'];

export function shade(hex: string, p: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(p < 0 ? v * (1 + p) : v + (255 - v) * p)));
  return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}

/** Tampilan avatar dari profil (gaya & warna baju); kulit/rambut dipilih tetap dari email. */
export function lookOf(row: Pick<PresenceRow, 'email' | 'avatar_style' | 'shirt_color'>): Look {
  const h = hashOf(row.email.toLowerCase());
  const color = row.shirt_color && /^#[0-9a-f]{6}$/i.test(row.shirt_color) ? row.shirt_color : SHIRT_COLORS[h % SHIRT_COLORS.length];
  const style = row.avatar_style ?? 'pendek';
  const base = { skin: SKINS[h % SKINS.length], hair: HAIRS[(h >> 4) % HAIRS.length], pants: PANTS[(h >> 8) % PANTS.length] };
  if (style === 'hijab') return { ...base, style, hijab: color, shirt: shade(color, 0.88) };
  return { ...base, style, shirt: color };
}

/** Tujuan avatar saat ini (fungsi murni). */
export function intentOf(
  p: Pick<Person, 'id' | 'tz' | 'sholat' | 'route' | 'activity' | 'idleSince' | 'lastMenu' | 'prayed'>,
  nowMs: number,
  prayer: PrayerTimes,
  toiletTakenByOther: boolean
): Intent {
  const ph: Phase = phaseAt(localMinutes(nowMs, p.tz), p.sholat, prayer);
  // Ruang kerja buka 24 jam: di luar jam kerja admin yang aktif tetap duduk di mejanya.
  if (p.activity === 'offline') return { kind: 'away' };
  if (ph === 'dzuhur' || ph === 'ashar') {
    const key = `${ph}:${localDate(nowMs, p.tz)}`;
    if (p.prayed !== key) return { kind: 'pray', prayer: ph, key };
    if (ph === 'dzuhur') return { kind: 'area', areas: ['Pantry', 'Lounge'], label: 'lounge' };
  }
  if (ph === 'istirahat') return { kind: 'area', areas: ['Pantry', 'Lounge'], label: 'lounge' };
  if (p.activity === 'idlePanjang') return { kind: 'area', areas: ['Lounge', 'Pantry'], label: 'lounge' };
  if (p.activity === 'idlePendek') {
    // Acak tapi tetap untuk satu kali idle: ke toilet atau ke pantry. Toilet hanya muat 1 orang.
    const toToilet = hashOf(p.id + (p.idleSince ?? '')) % 2 === 0;
    return toToilet && !toiletTakenByOther ? { kind: 'toilet' } : { kind: 'area', areas: ['Pantry'], label: 'pantry' };
  }
  return { kind: 'desk', menu: deskForRoute(p.route) ?? p.lastMenu ?? 'statistik' };
}

export const intentKeyOf = (i: Intent): string =>
  i.kind === 'desk' ? `desk:${i.menu}` : i.kind === 'area' ? `area:${i.areas.join(',')}` : i.kind === 'pray' ? `pray:${i.key}` : i.kind;

/** Lama wudhu & sholat di denah (detik). */
const WUDHU_S = 25;
const SHOLAT_S = 5 * 60;
const WALK_SPEED = 46; // piksel per detik

export class Office {
  readonly m: OfficeMap;
  readonly people = new Map<string, Person>();
  readonly seatOcc: SeatOcc = new Map();
  readonly spotOcc = new Map<number, string>();
  prayerFor: (city: string) => PrayerTimes = () => FALLBACK_PRAYER;
  reducedMotion = false;
  private counter = 0;

  constructor(m: OfficeMap) {
    this.m = m;
  }

  /** Sinkronkan daftar orang dari tabel kehadiran. */
  sync(rows: PresenceRow[], nowMs: number, meEmail: string | null): void {
    const seen = new Set<string>();
    for (const r of rows) {
      const id = r.email.toLowerCase();
      seen.add(id);
      const base = {
        name: displayNameOf(r),
        city: r.city?.trim() || '-',
        tz: (r.tz ?? 'WIB') as Zona,
        sholat: !!r.sholat_optin,
        look: lookOf(r),
        route: r.route,
        activity: activityOf(r, nowMs),
        idleSince: r.idle_since,
        me: !!meEmail && id === meEmail.toLowerCase()
      };
      const p = this.people.get(id);
      if (p) Object.assign(p, base);
      else
        this.people.set(id, {
          id,
          ...base,
          mode: 'off',
          tx: this.m.exit[0],
          ty: this.m.exit[1],
          px: this.m.exit[0] * T + 8,
          pb: this.m.exit[1] * T + 14,
          dir: 'right',
          path: [],
          final: null,
          onArrive: null,
          seat: null,
          spot: null,
          where: { kind: 'off' },
          intentKey: null,
          lastMenu: deskForRoute(r.route),
          seed: (this.counter++ * 1.7) % 10,
          cup: false,
          prayStage: null,
          stageUntil: 0,
          prayed: null
        });
    }
    // Baris yang hilang dari tabel: keluar kantor.
    for (const p of this.people.values()) if (!seen.has(p.id)) p.activity = 'offline';
  }

  /** Penempatan awal tanpa berjalan (saat halaman baru dibuka). */
  settle(nowMs: number): void {
    const keep = this.reducedMotion;
    this.reducedMotion = true;
    this.tick(nowMs, 0);
    for (let i = 0; i < 3; i++) this.tick(nowMs, 0);
    this.reducedMotion = keep;
  }

  tick(nowMs: number, dt: number): void {
    const nowS = nowMs / 1000;
    for (const p of this.people.values()) {
      // Tahapan sholat: wudhu → sajadah → selesai.
      if (p.prayStage === 'wudhu' && p.mode !== 'walk' && nowS >= p.stageUntil) {
        p.prayStage = 'sholat';
        if (!this.sendSpot(p, ['Mushola'], nowS)) p.prayStage = 'wudhu';
      } else if (p.prayStage === 'sholat' && p.mode !== 'walk' && p.where?.kind === 'spot' && p.where.area === 'Mushola' && nowS >= p.stageUntil) {
        p.prayed = p.intentKey?.startsWith('pray:') ? p.intentKey.slice(5) : p.prayed;
        p.prayStage = null;
      }
      const toiletOther = [...this.spotOcc.entries()].some(([sid, who]) => who !== p.id && this.m.spots[sid].area === 'Toilet');
      const intent = intentOf(p, nowMs, this.prayerFor(p.city), toiletOther);
      const key = intentKeyOf(intent);
      if (key !== p.intentKey || (intent.kind === 'pray' && !p.prayStage && p.mode !== 'walk')) {
        p.intentKey = key;
        this.act(p, intent, nowS);
      }
      this.step(p, dt);
    }
  }

  private act(p: Person, intent: Intent, nowS: number): void {
    if (intent.kind === 'away') {
      if (p.mode === 'off' || p.where?.kind === 'leaving') return;
      this.leave(p);
      return;
    }
    if (p.mode === 'off') this.spawn(p);
    if (intent.kind !== 'pray') p.prayStage = null;
    switch (intent.kind) {
      case 'desk':
        this.sendDesk(p, intent.menu);
        break;
      case 'area':
        if (p.where?.kind === 'spot' && intent.areas.includes(p.where.area)) return;
        this.sendSpot(p, intent.areas, nowS);
        break;
      case 'toilet':
        if (!this.sendSpot(p, ['Toilet'], nowS)) this.sendSpot(p, ['Pantry'], nowS);
        break;
      case 'pray': {
        // Mushola penuh → menunggu di pantry, bergiliran.
        const free = this.m.spots.some((s) => s.area === 'Mushola' && !this.spotOcc.has(s.id));
        if (!free) {
          if (!(p.where?.kind === 'spot' && p.where.area === 'Pantry')) this.sendSpot(p, ['Pantry'], nowS);
          p.intentKey = 'pray-wait';
          return;
        }
        p.prayStage = 'wudhu';
        if (!this.sendSpot(p, ['Wudhu'], nowS, () => (p.stageUntil = nowS + WUDHU_S))) {
          p.prayStage = 'sholat';
          this.sendSpot(p, ['Mushola'], nowS);
        }
        break;
      }
    }
  }

  private release(p: Person): void {
    if (p.seat) {
      const freed = p.seat;
      this.seatOcc.delete(freed);
      p.seat = null;
      this.promote(freed);
    }
    if (p.spot) {
      this.spotOcc.delete(p.spot.id);
      p.spot = null;
    }
  }

  /** Kursi utama kosong → orang di kursi tambahan meja yang sama pindah ke kursi utama. */
  private promote(freedKey: string): void {
    const pid = promotionFor(this.seatOcc, freedKey);
    const q = pid ? this.people.get(pid) : undefined;
    if (!q || !q.seat) return;
    const [di, si] = freedKey.split(':').map(Number);
    const d = this.m.desks[di];
    const s = seatPos(d, si);
    this.seatOcc.delete(q.seat);
    q.seat = freedKey;
    this.seatOcc.set(freedKey, q.id);
    this.goTo(q, s.tx, s.ty, { x: s.x, b: s.b }, () => {
      q.mode = s.mode;
      q.dir = s.dir;
    });
  }

  private goTo(p: Person, tx: number, ty: number, final: { x: number; b: number } | null, onArrive: () => void): boolean {
    const path = findPath(this.m, p.tx, p.ty, tx, ty);
    if (!path) return false;
    p.path = path;
    p.final = final;
    p.onArrive = onArrive;
    p.mode = 'walk';
    p.cup = false;
    if (this.reducedMotion) this.step(p, Infinity);
    return true;
  }

  private sendDesk(p: Person, menu: string): void {
    if (!MENU_BY_ID[menu]) menu = 'statistik';
    if (p.where?.kind === 'desk' && p.where.menu === menu && (p.seat || p.where.standing) && p.mode !== 'off') return;
    this.release(p);
    p.lastMenu = menu;
    const opts = freeSeats(this.m, this.seatOcc, menu);
    if (!opts.length) {
      // Semua kursi meja menu ini penuh (4 orang): berdiri di dekat meja.
      const d = this.m.desks.find((x) => x.menu === menu)!;
      const s = standNear(d);
      p.where = { kind: 'desk', menu, standing: true };
      this.goTo(p, s.tx, s.ty, null, () => {
        p.mode = 'stand';
        p.dir = 'up';
      });
      return;
    }
    const [d, si] = opts[0];
    const s = seatPos(d, si);
    p.seat = seatKey(d.idx, si);
    this.seatOcc.set(p.seat, p.id);
    p.where = { kind: 'desk', menu };
    if (
      !this.goTo(p, s.tx, s.ty, { x: s.x, b: s.b }, () => {
        p.mode = s.mode;
        p.dir = s.dir;
      })
    ) {
      this.release(p);
      p.where = null;
    }
  }

  private sendSpot(p: Person, areas: SpotArea[], nowS: number, after?: () => void): boolean {
    const free = this.m.spots.filter((s) => areas.includes(s.area) && !this.spotOcc.has(s.id));
    if (!free.length) return false;
    const s = free[hashOf(p.id + areas.join()) % free.length];
    this.release(p);
    p.spot = s;
    this.spotOcc.set(s.id, p.id);
    p.where = { kind: 'spot', area: s.area };
    const fin = s.pose === 'lounge' || s.pose === 'loungeBack' ? { x: s.x * T + 8, b: s.y * T + (s.pose === 'loungeBack' ? 11 : 13) } : null;
    const ok = this.goTo(p, s.x, s.y, fin, () => {
      p.mode = s.pose;
      p.dir = s.dir;
      p.cup = s.area === 'Pantry' && hashOf(p.id) % 3 !== 0;
      if (s.area === 'Mushola') p.stageUntil = nowS + SHOLAT_S;
      after?.();
    });
    if (!ok) {
      this.release(p);
      p.where = null;
    }
    return ok;
  }

  private leave(p: Person): void {
    this.release(p);
    p.prayStage = null;
    p.where = { kind: 'leaving' };
    if (
      !this.goTo(p, this.m.exit[0], this.m.exit[1], null, () => {
        p.mode = 'off';
        p.where = { kind: 'off' };
      })
    ) {
      p.mode = 'off';
      p.where = { kind: 'off' };
    }
  }

  private spawn(p: Person): void {
    p.tx = this.m.exit[0];
    p.ty = this.m.exit[1];
    p.px = p.tx * T + 8;
    p.pb = p.ty * T + 14;
    p.mode = 'stand';
    p.where = null;
  }

  private step(p: Person, dt: number): void {
    if (p.mode !== 'walk') return;
    let move = this.reducedMotion ? Infinity : WALK_SPEED * dt;
    while (move > 0) {
      let tgt: { x: number; b: number };
      if (p.path.length) {
        const [tx, ty] = p.path[0];
        tgt = { x: tx * T + 8, b: ty * T + 14 };
      } else if (p.final) tgt = p.final;
      else {
        p.mode = 'stand';
        const cb = p.onArrive;
        p.onArrive = null;
        cb?.();
        return;
      }
      const dx = tgt.x - p.px;
      const dy = tgt.b - p.pb;
      const d = Math.hypot(dx, dy);
      if (d > 0.01) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (d <= move) {
        p.px = tgt.x;
        p.pb = tgt.b;
        move -= d;
        if (p.path.length) [p.tx, p.ty] = p.path.shift()!;
        else p.final = null;
      } else {
        p.px += (dx / d) * move;
        p.pb += (dy / d) * move;
        move = 0;
      }
    }
  }

  seatActive(deskIdx: number, si: number): boolean {
    const pid = this.seatOcc.get(seatKey(deskIdx, si));
    const p = pid ? this.people.get(pid) : undefined;
    return !!p && (p.mode === 'sit' || p.mode === 'sitSide');
  }

  deskActive(deskIdx: number): boolean {
    return [0, 1, 2, 3].some((si) => this.seatActive(deskIdx, si));
  }

  /** Teks posisi untuk daftar di bawah denah. */
  whereText(p: Person, nowMs: number): string {
    const ph = phaseAt(localMinutes(nowMs, p.tz), p.sholat, this.prayerFor(p.city));
    const w = p.where;
    if (p.activity === 'offline' || !w || w.kind === 'off') return 'Offline';
    if (w.kind === 'leaving') return 'Keluar kantor';
    if (w.kind === 'desk') {
      const short = MENU_BY_ID[w.menu]?.short ?? w.menu;
      if (p.mode === 'walk') return `Menuju ${short}`;
      return short + (w.standing ? ' · berdiri' : p.mode === 'sitSide' ? ' · kursi tambahan' : '');
    }
    if (p.mode === 'walk') return `Menuju ${w.area.toLowerCase()}`;
    const labels: Record<SpotArea, string> = {
      Pantry: 'Di pantry',
      Lounge: 'Santai di lounge',
      Toilet: 'Ke toilet',
      Wudhu: 'Wudhu',
      Mushola: ph === 'ashar' ? 'Sholat Ashar' : 'Sholat Dzuhur'
    };
    return labels[w.area];
  }
}
