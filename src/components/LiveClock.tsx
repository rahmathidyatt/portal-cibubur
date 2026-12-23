import { useDisplaySettings } from '../hooks/useDisplaySettings';
import React, { useEffect, useState } from 'react';
import type { OfficeDaySchedule } from '../data/cibuburData';
import { formatLongDateId, getOfficeStatus, todayInJakarta } from '../utils/schedule';
import { useOfficeWeather, WeatherCard } from '../features/weather/WeatherCard';
import { WeatherBackdrop } from '../features/weather/WeatherBackdrop';

function partsInJakarta(d: Date): { hh: string; mm: string; ss: string } {
  const t = new Date(d.getTime() + 7 * 3_600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return { hh: p(t.getUTCHours()), mm: p(t.getUTCMinutes()), ss: p(t.getUTCSeconds()) };
}

/** Baris status beranda: tanggal + jam besar berdetik (WIB) dan cuaca kantor, dengan efek cuaca di latarnya. */
export const DateClock: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());
  const weather = useOfficeWeather();
  const display = useDisplaySettings();
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const { hh, mm, ss } = partsInJakarta(now);

  return (
    <div className="relative isolate flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      {display.weather && <WeatherBackdrop data={weather.data} />}
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-500">{formatLongDateId(todayInJakarta(now))}</p>
        <time dateTime={`${hh}:${mm}`} className="mt-1 block text-4xl font-bold tracking-tight tabular-nums text-slate-950 sm:text-5xl">
          {hh}
          <span className="clock-colon text-slate-400">:</span>
          {mm}
          <span className="ml-[0.18em] text-amber-500 tabular-nums">
            <span className="clock-digit"><span key={ss[0]} className="clock-roll">{ss[0]}</span></span>
            <span className="clock-digit"><span key={ss[1]} className="clock-roll">{ss[1]}</span></span>
          </span>
          <span className="ml-2 align-middle text-base font-semibold tracking-normal text-slate-500 sm:text-lg">WIB</span>
        </time>
      </div>
      {display.weather && <WeatherCard data={weather.data} failed={weather.failed} />}
    </div>
  );
};

/** Status kantor buka/tutup (dipakai di footer), diperbarui tiap menit. */
export const OfficeStatusBadge: React.FC<{ weeklyHours: OfficeDaySchedule[]; large?: boolean }> = ({ weeklyHours, large }) => {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const status = getOfficeStatus(weeklyHours, now);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${large ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'} ${
        status.isOpen ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'bg-white/55 backdrop-blur text-slate-700 ring-1 ring-white/90'
      }`}
    >
      <span aria-hidden="true" className={`${large ? 'h-2 w-2' : 'h-1.5 w-1.5'} rounded-full ${status.isOpen ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      Kantor {status.label.toLowerCase()}
    </span>
  );
};
