import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { calcCommission, DEFAULT_COMMISSION_PCT, DEFAULT_SPLIT, parseIdNumber, type PlCount } from './commission';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const input =
  'mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-base text-slate-900 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400 tabular-nums';
/** Rupiah lengkap tanpa pembulatan (desimal ditampilkan bila ada). */
const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID', { maximumFractionDigits: 6 })}`;
const groupDigits = (text: string) => {
  const d = text.replace(/\D/g, '');
  return d ? Number(d).toLocaleString('id-ID') : '';
};
const pctText = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });

/** Finance → Kalkulator: komisi dari harga, lalu dibagi ke Project Leader & selling. */
export const CommissionCalculatorPage: React.FC = () => {
  const [price, setPrice] = useState('');
  const [commissionPct, setCommissionPct] = useState(pctText(DEFAULT_COMMISSION_PCT));
  const [plCount, setPlCount] = useState<PlCount>(1);
  const [plPct, setPlPct] = useState(pctText(DEFAULT_SPLIT[1].plPct));
  const [sellingPct, setSellingPct] = useState(pctText(DEFAULT_SPLIT[1].sellingPct));

  const choosePl = (n: PlCount) => {
    setPlCount(n);
    setPlPct(pctText(DEFAULT_SPLIT[n].plPct));
    setSellingPct(pctText(DEFAULT_SPLIT[n].sellingPct));
  };

  const r = calcCommission({
    price: parseIdNumber(price),
    commissionPct: parseIdNumber(commissionPct),
    plCount,
    plPct: parseIdNumber(plPct),
    sellingPct: parseIdNumber(sellingPct)
  });

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-700">Finance</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Kalkulator</h1>
      </div>

      <section className={`${card} grid gap-4 sm:grid-cols-2`}>
        <label className="block text-xs font-semibold text-slate-700">
          Harga (exclude PPN)
          <input
            className={input}
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(groupDigits(e.target.value))}
            placeholder="mis. 1.000.000.000"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Komisi (%)
          <input className={input} inputMode="decimal" value={commissionPct} onChange={(e) => setCommissionPct(e.target.value)} />
        </label>
        <div className="text-xs font-semibold text-slate-700 sm:col-span-2">
          Jumlah Project Leader
          <div role="radiogroup" aria-label="Jumlah Project Leader" className="mt-1 grid max-w-xs grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {([1, 2] as PlCount[]).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={plCount === n}
                onClick={() => choosePl(n)}
                className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-bold ${plCount === n ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-600 hover:bg-white'}`}
              >
                {n} PL
              </button>
            ))}
          </div>
        </div>
        <label className="block text-xs font-semibold text-slate-700">
          Project Leader (% {plCount === 2 ? 'per orang' : ''})
          <input className={input} inputMode="decimal" value={plPct} onChange={(e) => setPlPct(e.target.value)} />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Selling (%)
          <input className={input} inputMode="decimal" value={sellingPct} onChange={(e) => setSellingPct(e.target.value)} />
        </label>
      </section>

      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900">Hasil</h2>
        <dl className="mt-3 divide-y divide-slate-100 text-sm">
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-slate-600">
              Komisi ({pctText(parseIdNumber(commissionPct))}% × harga)
            </dt>
            <dd className="text-lg font-bold tabular-nums text-slate-950">{rupiah(r.commission)}</dd>
          </div>
          {Array.from({ length: plCount }, (_, i) => (
            <div key={i} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-slate-600">
                Project Leader{plCount === 2 ? ` ${i + 1}` : ''} ({pctText(parseIdNumber(plPct))}%)
              </dt>
              <dd className="font-semibold tabular-nums text-slate-900">{rupiah(r.perPl)}</dd>
            </div>
          ))}
          {plCount === 2 && (
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-slate-600">Total Project Leader ({pctText(r.plTotalPct)}%)</dt>
              <dd className="font-semibold tabular-nums text-slate-900">{rupiah(r.plTotal)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-slate-600">Selling ({pctText(parseIdNumber(sellingPct))}%)</dt>
            <dd className="font-semibold tabular-nums text-slate-900">{rupiah(r.selling)}</dd>
          </div>
        </dl>
        {Math.abs(r.sharePct - 100) > 0.001 && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Total pembagian Project Leader + selling {pctText(r.sharePct)}%, bukan 100%.
          </p>
        )}
      </section>
    </div>
  );
};
