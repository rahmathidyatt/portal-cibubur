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

/**
 * Angka dari teks, format Indonesia maupun Inggris: "1.000.000.000", "2,5", "4,736,605.00", "4.736.605,00".
 * Bila ada titik & koma, yang paling belakang adalah desimal. Satu pemisah diikuti tepat 3 angka = ribuan.
 */
export function parseIdNumber(text: string): number {
  let t = text.replace(/[^\d,.-]/g, '');
  const lastDot = t.lastIndexOf('.');
  const lastComma = t.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? '.' : ',';
    const thousands = dec === '.' ? ',' : '.';
    t = t.split(thousands).join('').replace(dec, '.');
  } else {
    const sep = lastDot >= 0 ? '.' : lastComma >= 0 ? ',' : '';
    if (sep) {
      const parts = t.split(sep);
      const thousands = parts.length > 2 || (parts[1].length === 3 && parts[0].length > 0 && parts[0] !== '0');
      t = thousands ? parts.join('') : parts.join('.');
    }
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

/** Kalkulator KPR (hitung mundur): komisi yang ditransfer → komisi sebelum potongan → plafond KPR. */
export interface KprResult {
  /** Komisi sebelum potongan = ditransfer ÷ (100% − potongan). */
  gross: number;
  /** Nilai potongan (rupiah). */
  cut: number;
  /** Plafond KPR = komisi sebelum potongan ÷ % komisi. */
  plafond: number;
}

export function calcKpr(net: number, cutPct: number, commissionPct: number): KprResult {
  const keep = 1 - cutPct / 100;
  const gross = keep > 0 ? exact(net / keep) : 0;
  return { gross, cut: exact(gross - net), plafond: commissionPct > 0 ? exact(gross / (commissionPct / 100)) : 0 };
}
