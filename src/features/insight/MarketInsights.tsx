import React, { useEffect, useMemo, useState } from 'react';
import { BadgePercent, Calculator, ExternalLink, Landmark, Store, TrendingDown } from 'lucide-react';
import { card, input, label } from '../studio/StudioShared';
import { getClosingStore } from '../closing/closingStore';
import { computeStats, MONTH_SHORT } from '../closing/closingStats';
import { CLOSING_TYPES, type Closing } from '../closing/closing';
import {
  BI_RATE,
  CHECKED_ON,
  DEVELOPER_FUNDING,
  KPR_GROWTH,
  KPR_RATE_SHPR,
  kprSimulation,
  PAYMENT_SCHEME,
  PPN_DTP,
  ppnDtp,
  rupiah,
  SALES_BARRIERS,
  SALES_BY_TYPE,
  SALES_TOTAL,
  SHPR_SOURCE,
  type Source
} from './marketData';
import { fmtNum, fmtPct } from './propertyPriceData';

const checked = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${CHECKED_ON}T00:00:00Z`));

const SourceLink: React.FC<{ s: Source }> = ({ s }) => (
  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-900">
    {s.label} <ExternalLink className="h-3 w-3" />
  </a>
);

const Head: React.FC<{ Icon: React.FC<{ className?: string }>; title: string; sub?: string; sources?: Source[] }> = ({ Icon, title, sub, sources }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="flex items-start gap-2.5">
      <span aria-hidden="true" className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <p className="text-sm font-bold text-slate-950">{title}</p>
        {sub && <p className="mt-0.5 max-w-2xl text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
    {sources && (
      <div className="flex flex-col items-end gap-0.5">
        {sources.map((s) => (
          <SourceLink key={s.url} s={s} />
        ))}
      </div>
    )}
  </div>
);

/** Batang persentase mendatar (0–100%). */
const ShareBars: React.FC<{ rows: { label: string; share: number }[]; max?: number }> = ({ rows, max = 100 }) => (
  <ul className="mt-3 space-y-1.5">
    {rows.map((r) => (
      <li key={r.label} className="grid grid-cols-[minmax(110px,190px)_1fr_58px] items-center gap-2 text-xs">
        <span className="text-slate-700">{r.label}</span>
        <span className="relative h-3.5 rounded bg-slate-100">
          <span className="absolute inset-y-0 left-0 rounded bg-amber-400" style={{ width: `${(r.share / max) * 100}%` }} />
        </span>
        <span className="text-right tabular-nums text-slate-700">{fmtNum(r.share)}%</span>
      </li>
    ))}
  </ul>
);

/** Bagian tambahan Insight Properti: pasar rumah baru, suku bunga & KPR, PPN DTP, closing HUB Cibubur. */
export const MarketInsights: React.FC = () => (
  <div className="space-y-4">
    <MarketSection />
    <KprSection />
    <PpnSection />
    <ClosingSection />
    <p className="text-center text-[11px] text-slate-400">Data resmi dicek terakhir {checked}. Angka dari survei BI dibulatkan sesuai publikasi aslinya.</p>
  </div>
);

// ---------- Pasar rumah baru ----------

const MarketSection: React.FC = () => {
  const maxAbs = Math.max(...SALES_BY_TYPE.flatMap((r) => [Math.abs(r.q2), Math.abs(r.q3)]));
  return (
    <div className={card}>
      <Head
        Icon={TrendingDown}
        title="Pasar rumah baru · Triwulan III 2026"
        sub="Survei Bank Indonesia ke pengembang (pasar primer). Penjualan dibanding triwulan yang sama tahun lalu."
        sources={[SHPR_SOURCE]}
      />
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-bold text-slate-700">
            Penjualan rumah baru: {fmtPct(SALES_TOTAL.q3)} <span className="font-normal text-slate-500">(Tw II: {fmtPct(SALES_TOTAL.q2)})</span>
          </p>
          <ul className="mt-3 space-y-3">
            {SALES_BY_TYPE.map((r) => (
              <li key={r.type} className="text-xs">
                <p className="font-semibold text-slate-800">{r.type}</p>
                {([
                  ['Tw II', r.q2, 'bg-slate-300'],
                  ['Tw III', r.q3, r.q3 < 0 ? 'bg-slate-500' : 'bg-amber-400']
                ] as const).map(([q, v, color]) => (
                  <div key={q} className="mt-1 grid grid-cols-[44px_1fr_64px] items-center gap-2">
                    <span className="text-slate-500">{q}</span>
                    <span className="relative h-3 rounded bg-slate-100">
                      <span className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
                      <span
                        className={`absolute inset-y-0 rounded ${color}`}
                        style={v < 0 ? { right: '50%', width: `${(Math.abs(v) / maxAbs) * 50}%` } : { left: '50%', width: `${(v / maxAbs) * 50}%` }}
                      />
                    </span>
                    <span className="text-right tabular-nums text-slate-700">{fmtPct(v)}</span>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-5">
          <div>
            <p className="text-xs font-bold text-slate-700">Cara konsumen membayar rumah baru</p>
            <ShareBars rows={PAYMENT_SCHEME} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-700">Penghambat penjualan menurut pengembang</p>
            <ShareBars rows={SALES_BARRIERS} max={30} />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-700">Sumber dana pengembang</p>
            <ShareBars rows={DEVELOPER_FUNDING} />
          </div>
        </div>
      </div>
      <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs text-slate-700">
        Nilai KPR tetap tumbuh {fmtPct(KPR_GROWTH.yoyQ3)} setahun (Tw II: {fmtPct(KPR_GROWTH.yoyQ2)}). Artinya 7 dari 10 pembeli rumah baru memakai KPR, jadi kesiapan
        dokumen KPR klien sangat menentukan.
      </p>
    </div>
  );
};

// ---------- Suku bunga & simulasi KPR ----------

const num = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));

const KprSection: React.FC = () => {
  const [price, setPrice] = useState('1.000.000.000');
  const [dp, setDp] = useState('20');
  const [years, setYears] = useState('15');
  const [rate, setRate] = useState(String(KPR_RATE_SHPR).replace('.', ','));
  const [ratio, setRatio] = useState('30');
  const res = kprSimulation(num(price), num(dp), num(years), num(rate), num(ratio));

  return (
    <div className={card}>
      <Head Icon={Landmark} title="Suku bunga & simulasi KPR" sources={[BI_RATE.source, SHPR_SOURCE]} />
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-[11px] font-semibold text-slate-500">BI-Rate</dt>
          <dd className="mt-1 font-display text-xl font-extrabold text-slate-950">{fmtNum(BI_RATE.value)}%</dd>
          <dd className="text-[11px] text-slate-500">
            Naik dari {fmtNum(BI_RATE.previous)}% · {BI_RATE.decidedAt}
          </dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-[11px] font-semibold text-slate-500">Suku bunga KPR (survei BI)</dt>
          <dd className="mt-1 font-display text-xl font-extrabold text-slate-950">{fmtNum(KPR_RATE_SHPR)}%</dd>
          <dd className="text-[11px] text-slate-500">Relatif stabil dibanding Tw II 2026. Bunga tiap bank & promo berbeda.</dd>
        </div>
      </dl>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className={label} htmlFor="kpr-price">Harga rumah (Rp)</label>
            <input id="kpr-price" inputMode="numeric" className={input} value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.'))} />
          </div>
          <div>
            <label className={label} htmlFor="kpr-dp">Uang muka (%)</label>
            <input id="kpr-dp" inputMode="decimal" className={input} value={dp} onChange={(e) => setDp(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="kpr-years">Tenor (tahun)</label>
            <input id="kpr-years" inputMode="numeric" className={input} value={years} onChange={(e) => setYears(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="kpr-rate">Bunga per tahun (%)</label>
            <input id="kpr-rate" inputMode="decimal" className={input} value={rate} onChange={(e) => setRate(e.target.value)} />
          </div>
          <div>
            <label className={label} htmlFor="kpr-ratio">Batas cicilan dari gaji (%)</label>
            <input id="kpr-ratio" inputMode="decimal" className={input} value={ratio} onChange={(e) => setRatio(e.target.value)} />
          </div>
        </div>
        <div className="rounded-2xl bg-slate-950 p-4 text-white">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Calculator className="h-3.5 w-3.5" /> Hasil simulasi
          </p>
          {res ? (
            <dl className="mt-2 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-white/70">Cicilan per bulan</dt>
                <dd className="font-display text-xl font-extrabold tabular-nums">{rupiah(res.monthly)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/70">Pinjaman (pokok)</dt>
                <dd className="tabular-nums">{rupiah(res.loan)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/70">Total bunga</dt>
                <dd className="tabular-nums">{rupiah(res.totalInterest)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/70">Perkiraan gaji minimal</dt>
                <dd className="tabular-nums">{rupiah(res.minIncome)}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-white/70">Lengkapi isian dengan angka yang valid.</p>
          )}
          <p className="mt-3 text-[11px] leading-snug text-white/60">
            Bunga tetap sepanjang tenor (anuitas). Ini perkiraan, bukan penawaran bank: bunga promo/floating, biaya provisi, asuransi, dan ketentuan uang muka tiap bank
            berbeda.
          </p>
        </div>
      </div>
    </div>
  );
};

// ---------- PPN DTP ----------

const PpnSection: React.FC = () => {
  const [price, setPrice] = useState('3.000.000.000');
  const res = ppnDtp(num(price));
  return (
    <div className={card}>
      <Head Icon={BadgePercent} title={`Insentif PPN rumah ditanggung pemerintah · ${PPN_DTP.regulation}`} sub={PPN_DTP.period} sources={PPN_DTP.sources} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ul className="space-y-1.5 text-xs text-slate-700">
          {PPN_DTP.rules.map((r) => (
            <li key={r} className="flex gap-2">
              <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
              {r}
            </li>
          ))}
          <li className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">{PPN_DTP.note2027}</li>
        </ul>
        <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <label className={label} htmlFor="ppn-price">Harga jual rumah, belum termasuk PPN (Rp)</label>
          <input id="ppn-price" inputMode="numeric" className={input} value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.'))} />
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">PPN normal (11%)</dt>
              <dd className="tabular-nums">{rupiah(res.ppn)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Ditanggung pemerintah</dt>
              <dd className="font-bold tabular-nums text-emerald-700">{rupiah(res.covered)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-amber-200 pt-1.5">
              <dt className="font-semibold text-slate-800">PPN yang tetap dibayar</dt>
              <dd className="font-display text-lg font-extrabold tabular-nums text-slate-950">{rupiah(res.pay)}</dd>
            </div>
          </dl>
          {!res.eligible && num(price) > 0 && <p className="mt-2 text-xs font-semibold text-red-700">Harga di atas Rp5 miliar tidak mendapat insentif ini.</p>}
          <p className="mt-2 text-[11px] text-slate-500">Hanya berlaku bila semua syarat di samping terpenuhi. Pastikan ke pengembang/notaris.</p>
        </div>
      </div>
    </div>
  );
};

// ---------- Closing HUB Cibubur ----------

const ClosingSection: React.FC = () => {
  const [closings, setClosings] = useState<Closing[] | null>(null);
  useEffect(() => {
    let alive = true;
    getClosingStore()
      .list()
      .then((c) => alive && setClosings(c))
      .catch(() => alive && setClosings([]));
    return () => {
      alive = false;
    };
  }, []);
  const stats = useMemo(() => (closings ? computeStats(closings, '', 5) : null), [closings]);
  const months = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of closings ?? []) m.set(c.date.slice(0, 7), (m.get(c.date.slice(0, 7)) ?? 0) + 1);
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [closings]);
  if (!stats || stats.total === 0) return null;
  const first = [...closings!].sort((a, b) => a.date.localeCompare(b.date))[0].date;
  const since = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${first}T00:00:00Z`));
  const maxMonth = Math.max(...months.map(([, n]) => n));

  return (
    <div className={card}>
      <Head Icon={Store} title="Closing Brighton HUB Cibubur" sub={`Dari data closing yang dicatat di portal sejak ${since}. Tanpa nama agen.`} />
      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <div>
          {/* Judul kolom sejajar dengan dua kolom lain; total ada di kanan judul. */}
          <p className="flex justify-between gap-3 text-xs font-bold text-slate-700">
            <span>Transaksi tercatat</span>
            <span className="tabular-nums text-slate-950">{stats.total}</span>
          </p>
          <ul className="mt-2 space-y-1 text-xs">
            {CLOSING_TYPES.map((t) => (
              <li key={t} className="flex justify-between gap-3">
                <span className="text-slate-700">{t}</span>
                <span className="tabular-nums font-semibold">{stats.byType[t] ?? 0}</span>
              </li>
            ))}
          </ul>
          {months.length > 1 && (
            <ul className="mt-4 space-y-1">
              {months.map(([m, n]) => (
                <li key={m} className="grid grid-cols-[64px_1fr_28px] items-center gap-2 text-xs">
                  <span className="text-slate-600">
                    {MONTH_SHORT[Number(m.slice(5)) - 1]} {m.slice(0, 4)}
                  </span>
                  <span className="relative h-3 rounded bg-slate-100">
                    <span className="absolute inset-y-0 left-0 rounded bg-amber-400" style={{ width: `${(n / maxMonth) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="text-xs font-bold text-slate-700">Lokasi paling sering closing</p>
          <ol className="mt-2 space-y-1 text-xs">
            {stats.byLocation.map((r, i) => (
              <li key={r.label} className="flex justify-between gap-3">
                <span className="truncate text-slate-700">
                  {i + 1}. {r.label}
                </span>
                <span className="tabular-nums font-semibold">{r.count}</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <p className="text-xs font-bold text-slate-700">Unit bisnis paling aktif</p>
          <ol className="mt-2 space-y-1 text-xs">
            {stats.byUnit.map((r, i) => (
              <li key={r.label} className="flex justify-between gap-3">
                <span className="truncate text-slate-700">
                  {i + 1}. {r.label}
                </span>
                <span className="tabular-nums font-semibold">{r.count}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
};
