import React, { useEffect, useState } from 'react';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Moon, Sun } from 'lucide-react';
import { describeWeather, parseWeather, WEATHER_URL, type WeatherIcon, type WeatherNow } from './weather';

const ICON: Record<WeatherIcon, React.FC<{ className?: string }>> = {
  sun: Sun,
  moon: Moon,
  'sun-cloud': CloudSun,
  'moon-cloud': CloudMoon,
  cloud: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  storm: CloudLightning
};

const ICON_COLOR: Record<WeatherIcon, string> = {
  sun: 'text-amber-500',
  moon: 'text-slate-500',
  'sun-cloud': 'text-amber-500',
  'moon-cloud': 'text-slate-500',
  cloud: 'text-slate-500',
  fog: 'text-slate-400',
  drizzle: 'text-sky-600',
  rain: 'text-sky-600',
  storm: 'text-violet-600'
};

/** Ambil cuaca kantor dari Open-Meteo; diperbarui tiap 15 menit. */
export function useOfficeWeather(): { data: WeatherNow | null; failed: boolean } {
  const [data, setData] = useState<WeatherNow | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(WEATHER_URL);
        const w = res.ok ? parseWeather(await res.json()) : null;
        if (!alive) return;
        if (w) {
          setData(w);
          setFailed(false);
        } else setFailed(true);
      } catch {
        if (alive) setFailed(true);
      }
    };
    void load();
    const id = window.setInterval(() => void load(), 15 * 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  return { data, failed };
}

/** Cuaca sekarang + prakiraan hari ini di kantor Cibubur. */
export const WeatherCard: React.FC<{ data: WeatherNow | null; failed: boolean }> = ({ data, failed }) => {
  if (!data) {
    return failed ? null : (
      <div aria-hidden="true" className="h-10 w-36 animate-pulse rounded-full bg-white ring-1 ring-slate-200" />
    );
  }

  const now = describeWeather(data.code, data.isDay);
  const today = describeWeather(data.today.code, true);
  const Icon = ICON[now.icon];
  const detail = `Hari ini ${today.label.toLowerCase()} · ${data.today.min}°–${data.today.max}°${
    data.today.rainChance !== null ? ` · hujan ${data.today.rainChance}%` : ''
  } · Data cuaca: Open-Meteo`;
  return (
    <a
      href="https://open-meteo.com/"
      target="_blank"
      rel="noopener noreferrer"
      title={detail}
      aria-label={`Cuaca sekarang ${data.temp}° ${now.label}. ${detail}`}
      className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 ring-1 ring-slate-200 transition-colors hover:ring-amber-400"
    >
      <Icon className={`h-6 w-6 shrink-0 ${ICON_COLOR[now.icon]}`} aria-hidden="true" />
      <span className="text-lg font-bold tabular-nums text-slate-950">{data.temp}°</span>
      <span className="text-sm font-semibold text-slate-700">{now.label}</span>
    </a>
  );
};
