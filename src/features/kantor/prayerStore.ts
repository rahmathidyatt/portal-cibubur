/**
 * Jadwal sholat harian per kota dari api.myquran.com (gratis), disimpan di localStorage per kota per tanggal.
 * Gagal → perkiraan Dzuhur 12.00 & Ashar 15.15 lokal.
 */
import { readLocal, writeLocal } from '../../services/supabaseClient';
import { FALLBACK_PRAYER, parseCityId, parseJadwal, type PrayerTimes } from './time';

const API = 'https://api.myquran.com/v2/sholat';
const cityKey = (city: string) => `portal-cibubur:sholat-kota:${city.toLowerCase()}`;
const dayKey = (city: string, date: string) => `portal-cibubur:sholat:${city.toLowerCase()}:${date}`;

async function cityId(city: string): Promise<string | null> {
  const cached = readLocal<string | null>(cityKey(city), null);
  if (cached) return cached;
  const res = await fetch(`${API}/kota/cari/${encodeURIComponent(city)}`);
  const id = parseCityId(await res.json());
  if (id) writeLocal(cityKey(city), id);
  return id;
}

/** Jadwal kota untuk tanggal lokal "YYYY-MM-DD". */
export async function loadPrayerTimes(city: string, date: string): Promise<PrayerTimes> {
  const name = city.trim();
  if (!name || name === '-') return FALLBACK_PRAYER;
  const cached = readLocal<PrayerTimes | null>(dayKey(name, date), null);
  if (cached) return cached;
  try {
    const id = await cityId(name);
    if (!id) return FALLBACK_PRAYER;
    const [y, m, d] = date.split('-');
    const res = await fetch(`${API}/jadwal/${id}/${y}/${m}/${d}`);
    const times = parseJadwal(await res.json());
    if (!times) return FALLBACK_PRAYER;
    writeLocal(dayKey(name, date), times);
    return times;
  } catch {
    return FALLBACK_PRAYER;
  }
}
