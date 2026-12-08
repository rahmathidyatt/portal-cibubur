import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { card } from '../studio/StudioShared';
import {
  BUNDLED_POINTS,
  BUNDLED_RELEASES,
  cityTable,
  fmtNum,
  fmtPct,
  growth,
  latestPeriod,
  NATIONAL,
  periodLabel,
  prevPeriod,
  seriesOf,
  type HouseType,
  type IndexPoint,
  type Release
} from './propertyPriceData';
import { loadPropertyPrices } from './propertyPriceStore';

const HOME_REGION = 'Jabodebek-Banten';
const TYPE_LABEL: Record<HouseType, string> = { total: 'Semua tipe', kecil: 'Rumah kecil', menengah: 'Rumah menengah', besar: 'Rumah besar' };

/** Epigram → Harga properti: Indeks Harga Properti Residensial Bank Indonesia (pasar primer). */
export const PropertyPriceTool: React.FC = () => {
  const [data, setData] = useState<{ points: IndexPoint[]; releases: Release[] }>({ points: BUNDLED_POINTS, releases: BUNDLED_RELEASES });
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState<HouseType>('total');

  useEffect(() => {
    let alive = true;
    void loadPropertyPrices().then((d) => {
      if (alive) {
        setData(d);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const period = latestPeriod(data.points);
  const release = data.releases.find((r) => r.period === period) ?? data.releases[0];
  const cities = useMemo(() => cityTable(data.points, period), [data.points, period]);
  const series = useMemo(() => seriesOf(data.points, NATIONAL, type), [data.points, type]);
  const home = cities.find((c) => c.region === HOME_REGION);
  const nat = series.at(-1);
  const natYoy = type === 'total' && release?.period === period ? release.ihprYoy : growth(nat?.value, series.find((s) => s.period === prevPeriod(period, 4))?.value);

  return (
    <div className="space-y-4">
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-950">Indeks Harga Properti Residensial · {periodLabel(period)}</p>
            <p className="mt-0.5 max-w-2xl text-xs text-slate-500">
              Survei Bank Indonesia di pasar primer (rumah baru dari pengembang) di 18 kota. Angka berupa indeks (2018 = 100), bukan harga rupiah: 110 berarti harga
              rata-rata 10% di atas tahun 2018. Diperbarui otomatis setiap ada rilis baru (per triwulan).
            </p>
          </div>
          {release && (
            <a href={release.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900">
              Sumber: Bank Indonesia <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
        {loading && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Loader2 className="h-3 w-3 animate-spin" /> Memeriksa data terbaru…
          </p>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="IHPR nasional" value={nat ? fmtNum(nat.value) : '–'} note={`${fmtPct(natYoy)} setahun`} />
          <Stat label={HOME_REGION} value={home ? fmtNum(home.value) : '–'} note={`${fmtPct(home?.yoy ?? null)} setahun`} highlight />
          <Stat label="Penjualan rumah baru" value={fmtPct(release?.salesYoy ?? null)} note="dibanding setahun lalu" />
          <Stat label="Dibeli lewat KPR" value={release?.kprShare != null ? `${fmtNum(release.kprShare)}%` : '–'} note="dari total pembelian" />
        </dl>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-slate-950">Perkembangan indeks nasional</p>
          <div role="tablist" aria-label="Tipe rumah" className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {(Object.keys(TYPE_LABEL) as HouseType[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={type === t}
                onClick={() => setType(t)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${type === t ? 'bg-amber-400 text-slate-950' : 'text-slate-600'}`}
              >
                {TYPE_LABEL[t]}
              </button>
            ))}
          </div>
        </div>
        <LineChart points={series} />
      </div>

      <div className={card}>
        <p className="text-sm font-bold text-slate-950">Kenaikan harga per kota · {periodLabel(period)}</p>
        <p className="mt-0.5 text-xs text-slate-500">Dibanding triwulan yang sama tahun lalu, dihitung dari indeks BI. Urut dari kenaikan tertinggi.</p>
        <CityBars rows={cities} />
        <details className="mt-4">
          <summary className="cursor-pointer text-xs font-bold text-slate-700">Lihat tabel</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-1.5 pr-3 font-semibold">Kota</th>
                  <th className="py-1.5 pr-3 text-right font-semibold">Indeks</th>
                  <th className="py-1.5 pr-3 text-right font-semibold">Setahun</th>
                  <th className="py-1.5 text-right font-semibold">Triwulan lalu</th>
                </tr>
              </thead>
              <tbody>
                {cities.map((c) => (
                  <tr key={c.region} className={`border-t border-slate-100 ${c.region === HOME_REGION ? 'bg-amber-50 font-bold' : ''}`}>
                    <td className="py-1.5 pr-3 text-slate-900">{c.region}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{fmtNum(c.value)}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{fmtPct(c.yoy)}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtPct(c.qtq)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string; note: string; highlight?: boolean }> = ({ label, value, note, highlight }) => (
  <div className={`rounded-xl p-3 ${highlight ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-slate-50'}`}>
    <dt className="text-[11px] font-semibold text-slate-500">{label}</dt>
    <dd className="mt-1 font-display text-xl font-extrabold tabular-nums text-slate-950">{value}</dd>
    <dd className="text-[11px] text-slate-500">{note}</dd>
  </div>
);

/** Grafik garis indeks per triwulan, dengan titik & keterangan saat disentuh. */
const LineChart: React.FC<{ points: IndexPoint[] }> = ({ points }) => {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <p className="mt-4 text-xs text-slate-500">Data belum cukup.</p>;
  const W = 720;
  const H = 220;
  const pad = { l: 40, r: 12, t: 12, b: 26 };
  const vals = points.map((p) => p.value);
  const lo = Math.floor(Math.min(...vals));
  const hi = Math.ceil(Math.max(...vals));
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / Math.max(1, hi - lo)) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * i) / 3);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const h = hover === null ? null : points[hover];

  return (
    <div className="relative mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Grafik indeks harga properti nasional per triwulan">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize={10} fill="#64748b">
              {fmtNum(t, 0)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          p.period.endsWith('Q1') ? (
            <text key={p.period} x={x(i)} y={H - 8} textAnchor="middle" fontSize={10} fill="#64748b">
              {p.period.slice(0, 4)}
            </text>
          ) : null
        )}
        <path d={d} fill="none" stroke="#d97706" strokeWidth={2} strokeLinejoin="round" />
        {h && hover !== null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#94a3b8" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(h.value)} r={4.5} fill="#d97706" stroke="#fff" strokeWidth={2} />
          </>
        )}
        {points.map((p, i) => (
          <rect
            key={p.period}
            x={x(i) - (W - pad.l - pad.r) / (points.length - 1) / 2}
            y={0}
            width={(W - pad.l - pad.r) / (points.length - 1)}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onTouchStart={() => setHover(i)}
          />
        ))}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-slate-950 px-2.5 py-1.5 text-[11px] text-white shadow"
          style={{ left: `${(x(hover) / W) * 100}%` }}
        >
          <span className="font-bold">{periodLabel(h.period)}</span> · {fmtNum(h.value)}
        </div>
      )}
    </div>
  );
};

/** Batang mendatar kenaikan tahunan per kota; nol di tengah bila ada yang turun. */
const CityBars: React.FC<{ rows: ReturnType<typeof cityTable> }> = ({ rows }) => {
  const max = Math.max(0.5, ...rows.map((r) => Math.abs(r.yoy ?? 0)));
  const hasNeg = rows.some((r) => (r.yoy ?? 0) < 0);
  return (
    <ul className="mt-4 space-y-1.5">
      {rows.map((r) => {
        const v = r.yoy ?? 0;
        const pct = (Math.abs(v) / max) * (hasNeg ? 50 : 100);
        const home = r.region === HOME_REGION;
        return (
          <li key={r.region} className="grid grid-cols-[120px_1fr_64px] items-center gap-2 text-xs sm:grid-cols-[150px_1fr_70px]" title={`${r.region}: ${fmtPct(r.yoy)} setahun`}>
            <span className={`truncate ${home ? 'font-bold text-slate-950' : 'text-slate-700'}`}>{r.region}</span>
            <span className="relative h-3.5 rounded bg-slate-100">
              {hasNeg && <span className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />}
              <span
                className={`absolute inset-y-0 rounded ${v < 0 ? 'bg-slate-400' : home ? 'bg-amber-500' : 'bg-amber-300'}`}
                style={hasNeg ? (v < 0 ? { right: '50%', width: `${pct}%` } : { left: '50%', width: `${pct}%` }) : { left: 0, width: `${pct}%` }}
              />
            </span>
            <span className={`text-right tabular-nums ${home ? 'font-bold text-slate-950' : 'text-slate-600'}`}>{fmtPct(r.yoy)}</span>
          </li>
        );
      })}
    </ul>
  );
};
