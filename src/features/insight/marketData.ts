/**
 * Data pasar & aturan untuk Insight Properti. Semua angka berasal dari sumber resmi yang dicantumkan
 * (Bank Indonesia, Kementerian Keuangan/DJP). Jangan menambah angka tanpa sumber.
 * Dicek terakhir: 8 Desember 2026.
 */

export const CHECKED_ON = '2026-12-08';

export interface Source {
  label: string;
  url: string;
}

// ---------- Survei Harga Properti Residensial BI, Triwulan III 2026 ----------

export const SHPR_SOURCE: Source = {
  label: 'Bank Indonesia · SHPR Triwulan III 2026',
  url: 'https://www.bi.go.id/id/publikasi/laporan/Documents/SHPR_Tw_III_2026.pdf'
};

/** Pertumbuhan penjualan rumah baru per tipe (% yoy). */
export const SALES_BY_TYPE: { type: string; q2: number; q3: number }[] = [
  { type: 'Rumah kecil', q2: -2.88, q3: -4.95 },
  { type: 'Rumah menengah', q2: -10.51, q3: -15.42 },
  { type: 'Rumah besar', q2: 13.08, q3: -10.78 }
];
export const SALES_TOTAL = { q2: -2.36, q3: -8.43 };

/** Cara konsumen membayar rumah baru (% dari total pembelian). */
export const PAYMENT_SCHEME: { label: string; share: number }[] = [
  { label: 'KPR', share: 70.68 },
  { label: 'Tunai bertahap', share: 20.96 },
  { label: 'Tunai', share: 8.37 }
];

/** Sumber dana pembangunan pengembang (% dari total kebutuhan pembiayaan). */
export const DEVELOPER_FUNDING: { label: string; share: number }[] = [
  { label: 'Dana internal', share: 73.94 },
  { label: 'Pinjaman bank', share: 17.98 },
  { label: 'Pembayaran konsumen', share: 8.08 }
];

/** Faktor penghambat penjualan menurut pengembang (%). */
export const SALES_BARRIERS: { label: string; share: number }[] = [
  { label: 'Kenaikan harga bahan bangunan', share: 26.24 },
  { label: 'Perizinan / birokrasi', share: 17.17 },
  { label: 'Suku bunga KPR', share: 15.71 },
  { label: 'Perpajakan', share: 10.54 },
  { label: 'Uang muka KPR yang tinggi', share: 10.05 }
];

/** Nilai KPR tumbuh (% yoy / qtq), Tw III vs Tw II 2026. */
export const KPR_GROWTH = { yoyQ3: 4.8, yoyQ2: 4.7, qtqQ3: 1.4, qtqQ2: 1.24 };
/** Suku bunga KPR menurut SHPR: "relatif stabil dibandingkan triwulan II 2026 sebesar 7,47%". */
export const KPR_RATE_SHPR = 7.47;

// ---------- BI-Rate ----------

export const BI_RATE = {
  value: 6.0,
  previous: 5.75,
  decidedAt: 'RDG Bank Indonesia 17–18 November 2026',
  source: {
    label: 'Bank Indonesia · Siaran Pers RDG November 2026',
    url: 'https://www.bi.go.id/id/publikasi/ruang-media/news-release/Pages/sp_2825426.aspx'
  } as Source
};

// ---------- PPN DTP rumah (PMK 90/2025) ----------

export const PPN_DTP = {
  regulation: 'PMK Nomor 90 Tahun 2025',
  period: 'Penyerahan (BAST) Januari – Desember 2026',
  maxPrice: 5_000_000_000,
  coveredPortion: 2_000_000_000,
  /** Tarif efektif PPN rumah non-mewah: 12% × DPP 11/12 (PMK 131/2024). */
  effectiveRate: 0.11,
  rules: [
    'Harga jual paling banyak Rp5 miliar.',
    'Rumah tapak baru atau satuan rumah susun baru, diserahkan siap huni, dan sudah punya kode identitas rumah.',
    'PPN ditanggung pemerintah 100% untuk bagian harga jual sampai Rp2 miliar; sisanya di atas Rp2 miliar tetap kena PPN.',
    'Satu orang pribadi (1 NIK) untuk satu unit rumah; tidak harus rumah pertama.'
  ],
  sources: [
    { label: 'PMK 90/2025 (peraturan.go.id)', url: 'https://www.peraturan.go.id/filespengundangan/permenkeu-no-90%20-tahun-2025.pdf' },
    { label: 'DJP · PMK 131/2024, tarif efektif PPN 11%', url: 'https://www.pajak.go.id/id/artikel/pmk-1312024-tarif-ppn-sebelas-dua-belas' }
  ] as Source[],
  /** Status 2027: baru pernyataan pemerintah, aturan teknis (PMK) belum ditemukan saat dicek. */
  note2027: 'Menteri Keuangan menyatakan insentif diperpanjang hingga 31 Desember 2027, tetapi PMK untuk 2027 belum terbit saat data dicek.'
};

/** Hitung PPN rumah & bagian yang ditanggung pemerintah. Harga belum termasuk PPN. */
export function ppnDtp(price: number): { eligible: boolean; ppn: number; covered: number; pay: number } {
  const ppn = Math.round(price * PPN_DTP.effectiveRate);
  if (!(price > 0) || price > PPN_DTP.maxPrice) return { eligible: false, ppn: Math.max(0, ppn), covered: 0, pay: Math.max(0, ppn) };
  const covered = Math.round(Math.min(price, PPN_DTP.coveredPortion) * PPN_DTP.effectiveRate);
  return { eligible: true, ppn, covered, pay: ppn - covered };
}

// ---------- Simulasi KPR (anuitas, bunga tetap) ----------

export interface KprResult {
  loan: number;
  monthly: number;
  totalPaid: number;
  totalInterest: number;
  /** Penghasilan minimal agar cicilan ≤ rasio yang dipilih. */
  minIncome: number;
}

export function kprSimulation(price: number, dpPct: number, years: number, ratePct: number, maxRatioPct: number): KprResult | null {
  if (!(price > 0) || dpPct < 0 || dpPct >= 100 || !(years > 0) || ratePct < 0 || !(maxRatioPct > 0)) return null;
  const loan = Math.round(price * (1 - dpPct / 100));
  const n = Math.round(years * 12);
  const r = ratePct / 100 / 12;
  const monthly = r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n));
  const m = Math.round(monthly);
  return { loan, monthly: m, totalPaid: m * n, totalInterest: m * n - loan, minIncome: Math.round(monthly / (maxRatioPct / 100)) };
}

export const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString('id-ID')}`;
