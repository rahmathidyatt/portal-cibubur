/** Kalkulator komisi: harga × % komisi, lalu dibagi ke Project Leader (PL) & selling. */

export type PlCount = 1 | 2;

export interface CommissionInput {
  /** Harga (exclude PPN) dalam rupiah. */
  price: number;
  /** Persen komisi, mis. 2.5. */
  commissionPct: number;
  plCount: PlCount;
  /** Persen per PL, mis. 20 (1 PL) atau 15 (2 PL, masing-masing). */
  plPct: number;
  /** Persen selling, mis. 80 (1 PL) atau 70 (2 PL). */
  sellingPct: number;
}

/** Persen bawaan per kondisi (bisa diubah di kalkulator). */
export const DEFAULT_SPLIT: Record<PlCount, { plPct: number; sellingPct: number }> = {
  1: { plPct: 20, sellingPct: 80 },
  2: { plPct: 15, sellingPct: 70 }
};
export const DEFAULT_COMMISSION_PCT = 2.5;

export interface CommissionResult {
  commission: number;
  /** Bagian satu PL. */
  perPl: number;
  plTotal: number;
  plTotalPct: number;
  selling: number;
  /** Total persen PL + selling (harus 100). */
  sharePct: number;
}

/** Tanpa pembulatan rupiah; hanya membuang sisa galat pecahan komputer (mis. 0,1 + 0,2). */
const exact = (n: number) => Number(n.toFixed(6));

export function calcCommission(i: CommissionInput): CommissionResult {
  const commission = exact((i.price * i.commissionPct) / 100);
  const perPl = exact((commission * i.plPct) / 100);
  const plTotalPct = i.plPct * i.plCount;
  const selling = exact((commission * i.sellingPct) / 100);
  return { commission, perPl, plTotal: exact(perPl * i.plCount), plTotalPct, selling, sharePct: plTotalPct + i.sellingPct };
}

/** "1.000.000.000" / "1,5" → angka (titik = pemisah ribuan, koma = desimal). */
export function parseIdNumber(text: string): number {
  const t = text.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}
