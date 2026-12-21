import React, { useState } from 'react';
import { calcKpr, parseIdNumber } from './commission';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const input =
  'mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-base text-slate-900 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 tabular-nums';
/** Rupiah lengkap tanpa pembulatan (desimal ditampilkan bila ada). */
const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID', { maximumFractionDigits: 6 })}`;
const pct = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 4 });

/** Finance → Kalkulator KPR: dari komisi yang ditransfer bank, hitung mundur komisi kotor & plafond KPR. */
export const KprCalculatorPage: React.FC = () => {
  const [net, setNet] = useState('');
  const [cutPct, setCutPct] = useState('2');
  const [commPct, setCommPct] = useState('1');

  const n = parseIdNumber(net);
  const c = parseIdNumber(cutPct);
  const k = parseIdNumber(commPct);
  const r = calcKpr(n, c, k);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-700">Finance</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Kalkulator KPR</h1>
      </div>

      <section className={`${card} grid gap-4 sm:grid-cols-3`}>
        <label className="block text-xs font-semibold text-slate-700 sm:col-span-3">
          Komisi yang ditransfer bank
          <input className={input} inputMode="decimal" value={net} onChange={(e) => setNet(e.target.value)} placeholder="mis. 4.736.605" />
          {net.trim() && <span className="mt-1 block font-normal text-slate-500">Terbaca: {rupiah(n)}</span>}
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Potongan (%)
          <input className={input} inputMode="decimal" value={cutPct} onChange={(e) => setCutPct(e.target.value)} />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Komisi dari plafond (%)
          <input className={input} inputMode="decimal" value={commPct} onChange={(e) => setCommPct(e.target.value)} />
        </label>
      </section>

      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900">Hasil</h2>
        <dl className="mt-3 divide-y divide-slate-100 text-sm">
          <div className="py-2.5">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-slate-600">1. Komisi sebelum potongan</dt>
              <dd className="font-semibold tabular-nums text-slate-900">{rupiah(r.gross)}</dd>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {rupiah(n)} ÷ {pct(100 - c)}%
            </p>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-slate-600">Potongan {pct(c)}%</dt>
            <dd className="tabular-nums text-slate-700">{rupiah(r.cut)}</dd>
          </div>
          <div className="py-2.5">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-slate-600">2. Plafond KPR</dt>
              <dd className="text-lg font-bold tabular-nums text-slate-950">{rupiah(r.plafond)}</dd>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {rupiah(r.gross)} ÷ {pct(k)}%
            </p>
          </div>
        </dl>
      </section>
    </div>
  );
};
