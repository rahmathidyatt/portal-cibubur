import React, { useState } from 'react';
import { useAdmin } from '../../hooks/useAdmin';
import { useDisplaySettings } from '../../hooks/useDisplaySettings';
import { saveDisplaySettings, type DisplaySettings } from '../../services/settingsStore';

const ITEMS: { key: keyof DisplaySettings; label: string; hint: string }[] = [
  { key: 'mascot', label: 'Maskot Epigram', hint: 'Si O yang berjalan di bawah halaman pengunjung' },
  { key: 'weather', label: 'Cuaca', hint: 'Suhu & cuaca di samping jam beranda' }
];

/** Saklar tampilan halaman pengunjung (khusus super admin, di menu Kantor). */
export const DisplaySwitches: React.FC = () => {
  const { auth } = useAdmin();
  const current = useDisplaySettings();
  const [busy, setBusy] = useState<keyof DisplaySettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (key: keyof DisplaySettings) => {
    setBusy(key);
    setError(null);
    try {
      await saveDisplaySettings({ ...current, [key]: !current[key] }, auth);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-sm font-bold text-slate-950">Tampilan portal</h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {ITEMS.map(({ key, label, hint }) => {
          const on = current[key];
          return (
            <li key={key} className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 py-2.5 ring-1 ring-slate-200">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">{label}</span>
                <span className="block text-xs text-slate-500">{hint}</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`${label}: ${on ? 'tampil' : 'disembunyikan'}`}
                disabled={busy === key}
                onClick={() => void toggle(key)}
                className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors disabled:opacity-60 ${on ? 'bg-amber-400' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
};
