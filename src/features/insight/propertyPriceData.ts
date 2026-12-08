/**
 * Harga properti resmi: Survei Harga Properti Residensial (SHPR) Bank Indonesia, pasar primer.
 * IHPR = Indeks Harga Properti Residensial (2018 = 100) — indeks, bukan harga rupiah.
 * Data bawaan = rilis terakhir saat aplikasi dibuat; rilis baru dimasukkan ke tabel Supabase
 * (property_price_index & property_price_releases) dan otomatis dipakai.
 */

export type HouseType = 'total' | 'kecil' | 'menengah' | 'besar';
export const NATIONAL = 'Nasional';

export interface IndexPoint {
  /** "2026-Q3" */
  period: string;
  region: string;
  houseType: HouseType;
  value: number;
}

export interface Release {
  period: string;
  title: string;
  releasedOn: string;
  /** Pertumbuhan IHPR nasional (% yoy) seperti diumumkan BI. */
  ihprYoy: number;
  /** Pertumbuhan penjualan pasar primer (% yoy). */
  salesYoy: number | null;
  /** Pangsa pembelian lewat KPR (%). */
  kprShare: number | null;
  sourceUrl: string;
}

const QUARTERS = (from: number, to: number) => {
  const out: string[] = [];
  for (let y = from; y <= to; y++) for (let q = 1; q <= 4; q++) out.push(`${y}-Q${q}`);
  return out;
};

const NATIONAL_SERIES: Record<HouseType, string> = {
  kecil: '105.23 105.81 106.17 106.39 107.14 107.48 108.26 108.60 109.04 109.86 110.54 110.93 111.67 112.16 112.72 112.98 113.22 113.33 113.52 113.83 113.91 113.89 114.14',
  menengah: '104.34 104.70 104.94 105.44 106.60 107.17 108.01 108.83 109.55 110.08 110.65 110.86 111.30 111.68 112.12 112.31 112.57 113.07 113.44 113.57 113.56 114.01 114.15',
  besar: '102.28 102.46 102.72 103.15 103.55 103.84 104.24 104.62 104.96 105.39 106.01 106.28 106.57 106.93 107.11 107.30 107.60 107.68 107.88 108.07 108.14 108.41 108.50',
  total: '103.24 103.52 103.79 104.21 104.87 105.23 105.80 106.30 106.75 107.26 107.87 108.15 108.76 109.15 109.44 109.65 109.93 110.13 110.36 110.56 110.60 110.89 111.02'
};

/** Kota: IHPR total 2025-Q3 … 2026-Q3. */
const CITY_SERIES: [string, string][] = [
  ['Bandung', '110.22 110.31 110.32 111.10 111.28'],
  ['Bandar Lampung', '105.48 105.48 105.48 105.48 105.63'],
  ['Banjarmasin', '109.69 109.80 109.88 111.29 111.38'],
  ['Denpasar', '105.66 105.66 105.66 106.04 106.48'],
  ['Palembang', '108.56 108.59 108.61 108.62 108.62'],
  ['Semarang', '105.79 106.09 106.21 106.29 106.47'],
  ['Yogyakarta', '114.98 115.18 114.39 114.45 114.92'],
  ['Padang', '108.70 108.65 109.83 109.55 109.51'],
  ['Medan', '116.09 117.11 117.23 117.54 117.91'],
  ['Makassar', '110.46 110.55 110.58 110.93 111.05'],
  ['Manado', '112.88 112.90 112.77 113.18 113.05'],
  ['Surabaya', '108.44 108.67 108.66 108.57 108.61'],
  ['Pontianak', '120.18 120.85 119.96 120.74 121.97'],
  ['Batam', '110.56 111.61 111.81 112.34 112.74'],
  ['Balikpapan', '106.38 106.52 107.67 107.58 107.65'],
  ['Jabodebek-Banten', '110.05 110.19 110.24 110.49 110.59'],
  ['Pekanbaru', '115.87 115.84 115.84 119.62 120.09'],
  ['Samarinda', '108.99 109.00 109.12 109.12 109.85']
];

const nationalPeriods = QUARTERS(2021, 2026).slice(0, 23);
const cityPeriods = ['2025-Q3', '2025-Q4', '2026-Q1', '2026-Q2', '2026-Q3'];

export const BUNDLED_POINTS: IndexPoint[] = [
  ...(Object.keys(NATIONAL_SERIES) as HouseType[]).flatMap((houseType) =>
    NATIONAL_SERIES[houseType].split(' ').map((v, i) => ({ period: nationalPeriods[i], region: NATIONAL, houseType, value: Number(v) }))
  ),
  ...CITY_SERIES.flatMap(([region, s]) => s.split(' ').map((v, i) => ({ period: cityPeriods[i], region, houseType: 'total' as const, value: Number(v) })))
];

export const BUNDLED_RELEASES: Release[] = [
  {
    period: '2026-Q3',
    title: 'Survei Harga Properti Residensial Triwulan III 2026',
    releasedOn: '2026-11-06',
    ihprYoy: 0.58,
    salesYoy: -8.43,
    kprShare: 70.68,
    sourceUrl: 'https://www.bi.go.id/id/publikasi/laporan/Documents/SHPR_Tw_III_2026.pdf'
  }
];

// ---------- olah data ----------

const ROMAN = ['I', 'II', 'III', 'IV'];
/** "2026-Q3" → "Tw III 2026" */
export const periodLabel = (p: string) => {
  const [y, q] = p.split('-Q');
  return `Tw ${ROMAN[Number(q) - 1] ?? q} ${y}`;
};

export const prevPeriod = (p: string, back = 1) => {
  const [y, q] = p.split('-Q').map(Number);
  const idx = y * 4 + (q - 1) - back;
  return `${Math.floor(idx / 4)}-Q${(idx % 4) + 1}`;
};

/** Persen perubahan, 2 desimal; null bila data tidak lengkap. */
export const growth = (now: number | undefined, before: number | undefined) =>
  now === undefined || before === undefined || before === 0 ? null : Math.round(((now / before - 1) * 100) * 100) / 100;

export function seriesOf(points: IndexPoint[], region: string, houseType: HouseType) {
  return points
    .filter((p) => p.region === region && p.houseType === houseType)
    .sort((a, b) => a.period.localeCompare(b.period));
}

export interface CityRow {
  region: string;
  value: number;
  yoy: number | null;
  qtq: number | null;
}

/** Per kota pada periode terakhir yang tersedia, diurutkan pertumbuhan tahunan tertinggi. */
export function cityTable(points: IndexPoint[], period: string): CityRow[] {
  const at = new Map(points.filter((p) => p.houseType === 'total').map((p) => [`${p.region}|${p.period}`, p.value]));
  const regions = [...new Set(points.filter((p) => p.region !== NATIONAL && p.period === period && p.houseType === 'total').map((p) => p.region))];
  return regions
    .map((region) => {
      const value = at.get(`${region}|${period}`)!;
      return { region, value, yoy: growth(value, at.get(`${region}|${prevPeriod(period, 4)}`)), qtq: growth(value, at.get(`${region}|${prevPeriod(period)}`)) };
    })
    .sort((a, b) => (b.yoy ?? -99) - (a.yoy ?? -99) || a.region.localeCompare(b.region));
}

export const latestPeriod = (points: IndexPoint[]) =>
  points.filter((p) => p.region === NATIONAL && p.houseType === 'total').reduce((m, p) => (p.period > m ? p.period : m), '');

export const fmtNum = (n: number, digits = 2) => n.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const fmtPct = (n: number | null) => (n === null ? '–' : `${n > 0 ? '+' : ''}${fmtNum(n)}%`);
