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
      <div aria-hidden="true" className="h-[76px] w-full animate-pulse rounded-2xl bg-white ring-1 ring-slate-200 sm:w-[300px]" />
    );
  }

  const now = describeWeather(data.code, data.isDay);
  const today = describeWeather(data.today.code, true);
  const Icon = ICON[now.icon];
  return (
    <div className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200 sm:w-[300px]">
      <Icon className={`h-10 w-10 shrink-0 ${ICON_COLOR[now.icon]}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tabular-nums text-slate-950">{data.temp}°</span>
          <span className="truncate text-sm font-semibold text-slate-800">{now.label}</span>
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          <span className="whitespace-nowrap">Hari ini {today.label.toLowerCase()}</span>
          {' · '}
          <span className="whitespace-nowrap">
            {data.today.min}°–{data.today.max}°
          </span>
          {data.today.rainChance !== null && (
            <>
              {' · '}
              <span className="whitespace-nowrap">hujan {data.today.rainChance}%</span>
            </>
          )}
        </p>
      </div>
      <a
        href="https://open-meteo.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="self-end text-[10px] text-slate-400 hover:text-slate-600"
        title="Data cuaca: Open-Meteo"
      >
        Open-Meteo
      </a>
    </div>
  );
};
