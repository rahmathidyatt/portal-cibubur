import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { todayInJakarta } from '../../utils/schedule';
import { agentUnit, DAY_NAMES_ID, displayName, MONTH_NAMES_ID, monthLabel, previousMonth, weekdayOf } from './engine';
import type { PublishedSchedule } from './requests';
import { getScheduleStore } from './scheduleStore';

const DAY_SHORT = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const inputClass =
  'w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400';

const dayName = (iso: string) => {
  const n = DAY_NAMES_ID[weekdayOf(iso)];
  return n.charAt(0) + n.slice(1).toLowerCase();
};
const dayNum = (iso: string) => Number(iso.slice(8));

/**
 * Floor Time untuk pengunjung (sementara tanpa request): jadwal 1 bulan penuh dalam kalender
 * + tabel kehadiran bulan lalu per agen (data yang dimasukkan admin saat menyusun jadwal).
 */
export const FloorTimeMonth: React.FC = () => {
  const store = getScheduleStore();
  const today = todayInJakarta();
  const [schedule, setSchedule] = useState<PublishedSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [y, m] = today.split('-').map(Number);
        // Bulan berjalan; bila belum terbit, pakai jadwal terbaru yang ada.
        let s = await store.getSchedule(y, m);
        if (!s) {
          const list = await store.listSchedules();
          if (list[0]) s = await store.getSchedule(list[0].year, list[0].month);
        }
        if (alive) setSchedule(s);
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Gagal memuat jadwal floor time.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [store, today]);

  const data = schedule?.data;
  const needle = search.trim().toLowerCase();
  const hit = (name: string) => needle !== '' && name.toLowerCase().includes(needle);

  const rows = useMemo(() => {
    if (!data) return [];
    const count = new Map<string, number>();
    // Hanya jadwal di bulan ini (minggu terakhir bisa memuat tanggal bulan berikutnya).
    for (const [key, list] of Object.entries(data.assignments)) {
      if (Number(key.slice(5, 7)) !== data.month) continue;
      for (const e of list) count.set(e.agentId, (count.get(e.agentId) ?? 0) + 1);
    }
    return data.agents
      .map((a) => ({ id: a.id, name: displayName(a), unit: agentUnit(a), attendance: a.attendance, scheduled: count.get(a.id) ?? 0 }))
      .filter((r) => r.scheduled > 0 || r.attendance > 0)
      .sort((a, b) => b.attendance - a.attendance || a.name.localeCompare(b.name, 'id'));
  }, [data]);

  if (loading) return <p className="text-sm text-slate-500">Memuat jadwal floor time…</p>;
  if (error) return <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if (!schedule || !data) {
    return <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Jadwal floor time bulanan belum diterbitkan oleh staf kantor.</p>;
  }

  const [py, pm] = previousMonth(data.year, data.month);
  const prevLabel = monthLabel(py, pm);
  const shown = needle ? rows.filter((r) => hit(r.name)) : rows;
  const allDates = data.weeks.flatMap((w) => w.dates).filter((d) => weekdayOf(d) <= 5);
  const inMonth = (d: string) => Number(d.slice(5, 7)) === data.month;

  const dayCell = (date: string, compact: boolean) => {
    const holiday = data.holidays[date];
    const slots = data.slots.filter((s) => s.date === date).sort((a, b) => a.shiftIndex - b.shiftIndex);
    const isToday = date === today;
    const past = date < today;
    return (
      <div
        key={date}
        className={`flex min-h-[120px] flex-col rounded-xl p-2 ring-1 ${
          isToday ? 'bg-amber-50 ring-2 ring-amber-400' : holiday !== undefined ? 'bg-red-50 ring-red-200' : 'bg-white ring-slate-200'
        } ${past && !isToday ? 'opacity-60' : ''} ${!inMonth(date) ? 'opacity-40' : ''}`}
      >
        <p className="flex items-baseline justify-between gap-1">
          <span className={`font-display text-base font-extrabold ${isToday ? 'text-amber-700' : 'text-slate-950'}`}>{dayNum(date)}</span>
          {compact ? (
            <span className="text-[10px] font-semibold text-slate-400">{isToday ? 'Hari ini' : ''}</span>
          ) : (
            <span className="text-xs font-semibold text-slate-500">
              {dayName(date)}, {dayNum(date)} {MONTH_NAMES_ID[Number(date.slice(5, 7)) - 1]}
              {isToday ? ' · Hari ini' : ''}
            </span>
          )}
        </p>
        {holiday !== undefined ? (
          <p className="mt-1 text-[11px] font-semibold text-red-800">Libur · {holiday}</p>
        ) : (
          slots.map((slot) => {
            const entries = data.assignments[slot.key] ?? [];
            return (
              <div key={slot.key} className="mt-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
                  {slot.shiftName} · {slot.timeLabel.replace('-', '–')}
                </p>
                <ul className={compact ? 'mt-0.5 space-y-0.5' : 'mt-0.5 grid grid-cols-2 gap-x-3 gap-y-0.5'}>
                  {entries.map((e) => (
                    <li
                      key={e.agentId}
                      title={e.displayName}
                      translate="no"
                      className={`notranslate truncate text-[11px] font-semibold leading-tight ${hit(e.displayName) ? 'rounded bg-amber-300 px-1 text-slate-950' : 'text-slate-800'}`}
                    >
                      {e.displayName}
                    </li>
                  ))}
                  {entries.length === 0 && <li className="text-[11px] text-slate-400">Belum terisi</li>}
                </ul>
              </div>
            );
          })
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Jadwal Floor Time {monthLabel(data.year, data.month)}</h2>
            <p className="mt-0.5 text-xs text-slate-500">Jadwal lengkap 1 bulan. Ketik nama/kode untuk menandai jadwal Anda.</p>
          </div>
          <label className="relative sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input aria-label="Cari nama agen" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama / kode agen" className={inputClass} />
          </label>
        </div>

        {/* Desktop/tablet: kalender Senin–Sabtu. */}
        <div className="mt-4 hidden md:block">
          <div className="grid grid-cols-6 gap-2 pb-1">
            {DAY_SHORT.map((d) => (
              <p key={d} className="text-center text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {d}
              </p>
            ))}
          </div>
          <div className="space-y-2">
            {data.weeks.map((w) => {
              const days = w.dates.filter((d) => weekdayOf(d) <= 5);
              return (
                <div key={w.weekNo} className="grid grid-cols-6 gap-2">
                  {Array.from({ length: 6 }, (_, i) => {
                    const d = days.find((x) => weekdayOf(x) === i);
                    return d ? dayCell(d, true) : <div key={i} aria-hidden="true" />;
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* HP: daftar per hari. */}
        <div className="mt-4 space-y-2 md:hidden">{allDates.filter(inMonth).map((d) => dayCell(d, false))}</div>

        {data.notes.length > 0 && (
          <ul className="mt-4 space-y-1 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-700">
            {data.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-lg font-bold text-slate-950">Kehadiran bulan lalu</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Total kehadiran {prevLabel} per agen (data kantor yang dipakai menyusun jadwal), dan jumlah jadwal floor time {monthLabel(data.year, data.month)}.
        </p>
        <div className="mt-3 max-h-[520px] overflow-auto rounded-xl ring-1 ring-slate-200">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead className="sticky top-0 bg-stone-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 font-semibold">No</th>
                <th className="px-3 py-2 font-semibold">Agen</th>
                <th className="px-3 py-2 font-semibold">Unit</th>
                <th className="px-3 py-2 text-right font-semibold">Kehadiran {MONTH_NAMES_ID[pm - 1]}</th>
                <th className="px-3 py-2 text-right font-semibold">Jadwal {MONTH_NAMES_ID[data.month - 1]}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={r.id} className={`border-t border-slate-100 ${hit(r.name) ? 'bg-amber-50' : ''}`}>
                  <td className="px-3 py-1.5 text-xs text-slate-500">{i + 1}</td>
                  <td translate="no" className="notranslate px-3 py-1.5 font-semibold text-slate-900">
                    {r.name}
                  </td>
                  <td className="px-3 py-1.5 text-xs text-slate-600">{r.unit}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{r.attendance}</td>
                  <td className="px-3 py-1.5 text-right font-mono tabular-nums">{r.scheduled}</td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-xs text-slate-500">
                    Nama tidak ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
