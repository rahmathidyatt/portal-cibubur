/** Cuaca kantor (Canadian Broadway, Cileungsi) dari Open-Meteo: gratis, tanpa kunci API, data CC BY 4.0. */

// Kantor Canadian Broadway CB.B 30-31, Limus Nunggal (plus code 6P58JXM8+P4).
export const OFFICE_COORDS = { lat: -6.36569, lon: 106.96531 };

export const WEATHER_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${OFFICE_COORDS.lat}&longitude=${OFFICE_COORDS.lon}` +
  '&current=temperature_2m,weather_code,is_day' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
  '&timezone=Asia%2FJakarta&forecast_days=1';

export type WeatherIcon = 'sun' | 'moon' | 'sun-cloud' | 'moon-cloud' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'storm';

export interface WeatherNow {
  temp: number;
  code: number;
  isDay: boolean;
  today: { code: number; max: number; min: number; rainChance: number | null };
}

/** Kode cuaca WMO → keterangan bahasa Indonesia & ikon. */
export function describeWeather(code: number, isDay = true): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: 'Cerah', icon: isDay ? 'sun' : 'moon' };
  if (code === 1) return { label: 'Cerah berawan', icon: isDay ? 'sun-cloud' : 'moon-cloud' };
  if (code === 2) return { label: 'Berawan', icon: isDay ? 'sun-cloud' : 'moon-cloud' };
  if (code === 3) return { label: 'Mendung', icon: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Berkabut', icon: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Gerimis', icon: 'drizzle' };
  if (code === 61 || code === 80) return { label: 'Hujan ringan', icon: 'rain' };
  if (code === 63 || code === 81) return { label: 'Hujan sedang', icon: 'rain' };
  if (code === 65 || code === 82 || code === 66 || code === 67) return { label: 'Hujan lebat', icon: 'rain' };
  if (code >= 95) return { label: 'Hujan petir', icon: 'storm' };
  return { label: 'Berawan', icon: 'cloud' };
}

/** Ambil data mentah Open-Meteo menjadi bentuk yang dipakai kartu cuaca; null bila tidak lengkap. */
export function parseWeather(json: unknown): WeatherNow | null {
  const j = json as {
    current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
    daily?: {
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: (number | null)[];
    };
  };
  const c = j?.current;
  const d = j?.daily;
  if (!c || typeof c.temperature_2m !== 'number' || typeof c.weather_code !== 'number') return null;
  if (!d || typeof d.temperature_2m_max?.[0] !== 'number' || typeof d.temperature_2m_min?.[0] !== 'number') return null;
  const chance = d.precipitation_probability_max?.[0];
  return {
    temp: Math.round(c.temperature_2m),
    code: c.weather_code,
    isDay: c.is_day !== 0,
    today: {
      code: d.weather_code?.[0] ?? c.weather_code,
      max: Math.round(d.temperature_2m_max[0]),
      min: Math.round(d.temperature_2m_min[0]),
      rainChance: typeof chance === 'number' ? Math.round(chance) : null
    }
  };
}
