import React from 'react';
import { formatPhone, phoneDigits, phoneVariants, shownPhone } from './suratLayout';

const input =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400';
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1';

/**
 * Nomor telepon + cara penulisannya. Format otomatis per 4 angka dari belakang,
 * bisa dipilih "4 di awal" atau diatur sendiri spasinya (angka harus tetap sama).
 */
export const PhoneField: React.FC<{
  raw: string;
  shown: string;
  onChange: (raw: string, shown: string) => void;
}> = ({ raw, shown, onChange }) => {
  const ok = phoneDigits(raw).length >= 9;
  const current = shownPhone({ telepon: raw, teleponTampil: shown });
  const custom = shown.replace(/[^\d ]/g, '').replace(/\s+/g, ' ').trim();
  const mismatch = !!custom && custom.replace(/ /g, '') !== phoneDigits(raw);

  return (
    <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
      <label className="block">
        <span className={labelCls}>Nomor telepon</span>
        <input
          className={input}
          inputMode="tel"
          value={raw}
          onChange={(e) => onChange(e.target.value, formatPhone(e.target.value))}
          placeholder="mis. 081130098170"
        />
      </label>
      <label className="block">
        <span className={labelCls}>Ditulis sebagai</span>
        <input className={input} inputMode="tel" disabled={!ok} value={ok ? shown || current : ''} onChange={(e) => onChange(raw, e.target.value)} placeholder="otomatis" />
      </label>
      {ok && (
        <div className="-mt-1 flex flex-wrap items-center gap-1.5 sm:col-span-2">
          {phoneVariants(raw).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={current === v}
              onClick={() => onChange(raw, v)}
              className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                current === v ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
              }`}
            >
              {v}
            </button>
          ))}
          <span className="text-xs text-slate-500">atau atur spasinya sendiri di kolom kanan.</span>
          {mismatch && <span className="w-full text-xs text-red-700">Angkanya berbeda dari nomor telepon, jadi dipakai format otomatis.</span>}
        </div>
      )}
    </div>
  );
};
