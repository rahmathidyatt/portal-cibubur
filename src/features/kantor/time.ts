/** Jam lokal admin, fase kerja/istirahat/sholat, dan jadwal sholat per kota. */
export type Zona = 'WIB' | 'WITA' | 'WIT';
export const ZONA_OFFSET: Record<Zona, number> = { WIB: 7, WITA: 8, WIT: 9 };

export type Phase = 'tutup' | 'kerja' | 'istirahat' | 'dzuhur' | 'ashar';

export interface PrayerTimes {
  dzuhur: number; // menit sejak 00.00 lokal
  ashar: number;
}
/** Perkiraan bila jadwal kota gagal diambil. */
export const FALLBACK_PRAYER: PrayerTimes = { dzuhur: 12 * 60, ashar: 15 * 60 + 15 };

const OPEN = 8 * 60;
const CLOSE = 17 * 60;
const BREAK_START = 12 * 60;
const BREAK_END = 13 * 60;
/** Lama jendela sholat di denah (wudhu + sholat). */
export const PRAYER_WINDOW = 20;

/** Menit sejak tengah malam di zona admin. */
export function localMinutes(nowMs: number, tz: Zona): number {
  const d = new Date(nowMs + ZONA_OFFSET[tz] * 3600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Tanggal lokal "YYYY-MM-DD" di zona admin. */
export function localDate(nowMs: number, tz: Zona): string {
  return new Date(nowMs + ZONA_OFFSET[tz] * 3600_000).toISOString().slice(0, 10);
}

/** Di luar jam kerja (sebelum 08.00 atau mulai 17.00 waktu setempat). */
export const outsideWorkHours = (t: number): boolean => t < OPEN || t >= CLOSE;

export function formatClock(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}.${String(min % 60).padStart(2, '0')}`;
}

/**
 * Fase admin pada menit lokal t.
 * Dzuhur: di awal istirahat (12.00, atau jam Dzuhur bila lebih siang) selama 20 menit, lalu istirahat.
 * Ashar: mulai jam Ashar kota selama 20 menit, lalu kembali bekerja. Sholat hanya untuk yang opt-in.
 */
export function phaseAt(t: number, sholat: boolean, prayer: PrayerTimes = FALLBACK_PRAYER): Phase {
  if (t < OPEN || t >= CLOSE) return 'tutup';
  if (t >= BREAK_START && t < BREAK_END) {
    const dz = Math.max(BREAK_START, prayer.dzuhur);
    return sholat && t >= dz && t < dz + PRAYER_WINDOW ? 'dzuhur' : 'istirahat';
  }
  if (sholat && t >= prayer.ashar && t < prayer.ashar + PRAYER_WINDOW) return 'ashar';
  return 'kerja';
}

const toMin = (hhmm: unknown): number | null => {
  const m = typeof hhmm === 'string' ? /^(\d{1,2}):(\d{2})/.exec(hhmm) : null;
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Ambil Dzuhur & Ashar dari jawaban api.myquran.com/v2/sholat/jadwal. */
export function parseJadwal(json: unknown): PrayerTimes | null {
  const j = (json as { data?: { jadwal?: Record<string, unknown> } })?.data?.jadwal;
  const dzuhur = toMin(j?.dzuhur);
  const ashar = toMin(j?.ashar);
  return dzuhur !== null && ashar !== null ? { dzuhur, ashar } : null;
}

/** Ambil id kota pertama dari jawaban api.myquran.com/v2/sholat/kota/cari. */
export function parseCityId(json: unknown): string | null {
  const list = (json as { data?: { id?: string | number }[] })?.data;
  const id = Array.isArray(list) && list.length ? list[0]?.id : null;
  return id === null || id === undefined ? null : String(id);
}
