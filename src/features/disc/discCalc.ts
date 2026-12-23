/**
 * Hitung DISC persis seperti Google Sheet "Software DISC":
 * jawaban (A–D) → huruf D/I/S/C/* per nomor (sheet Input) → jumlah Line 1 (Paling Ada) & Line 2 (Paling Kurang),
 * Line 3 = Line 1 − Line 2 → nilai grafik dari tabel Sheet3 → pola 1–40 (sheet Result) → deskripsi dari sheet Def.
 */
import DATA from './discData.json';

export type Letter = 'D' | 'I' | 'S' | 'C' | '*';
export type Choice = 'A' | 'B' | 'C' | 'D';
/** Jawaban satu nomor: [Paling Ada, Paling Kurang]. */
export type Answer = [Choice, Choice];

export interface DiscProfile {
  code: string;
  title: string;
  traits: string[];
  job: string;
  desc: string;
}

/** Nilai grafik D, I, S, C. */
export type Graph = [number, number, number, number];

export interface DiscResult {
  /** Jumlah D, I, S, C, * (Paling Ada / Paling Kurang). */
  line1: [number, number, number, number, number];
  line2: [number, number, number, number, number];
  /** Line 1 − Line 2 untuk D, I, S, C. */
  line3: [number, number, number, number];
  graph1: Graph;
  graph2: Graph;
  graph3: Graph;
  /** Nomor pola 1–40, atau null bila tidak cocok dengan pola mana pun (di Excel tampil error). */
  pattern1: number | null;
  pattern2: number | null;
  pattern3: number | null;
}

const MAP = DATA.map as Record<string, { P: string[]; K: string[] }>;
const T1 = DATA.t1 as number[][];
const T2 = DATA.t2 as number[][];
const T3 = DATA.t3 as number[][];
export const PROFILES = DATA.profiles as DiscProfile[];

const CHOICES: Choice[] = ['A', 'B', 'C', 'D'];
const KEYS: Letter[] = ['D', 'I', 'S', 'C', '*'];

/** VLOOKUP perkiraan: baris terakhir dengan kunci ≤ nilai. Tabel Line 1/2 berkunci 0–20, Line 3 berkunci −22…22. */
function lookupCount(table: number[][], count: number): number[] {
  return table[Math.max(0, Math.min(table.length - 1, Math.floor(count)))];
}
function lookupChange(x: number): number[] {
  let row = T3[0];
  for (const r of T3) if (r[0] <= x) row = r;
  return row.slice(1);
}

/** 40 aturan pola, urutan sama dengan kolom BH–CU di sheet Result (pola pertama yang cocok dipakai). */
export function classify([D, I, S, C]: Graph): number | null {
  const p = (x: number) => x > 0;
  const rules: boolean[] = [
    !p(D) && !p(I) && !p(S) && p(C),
    p(D) && !p(I) && !p(S) && !p(C),
    p(D) && !p(I) && !p(S) && p(C) && C >= D,
    p(D) && p(I) && !p(S) && !p(C) && I >= D,
    p(D) && p(I) && !p(S) && p(C) && I >= D && D >= C,
    p(D) && p(I) && p(S) && !p(C) && I >= D && D >= S,
    p(D) && p(I) && p(S) && !p(C) && I >= S && S >= D,
    p(D) && !p(I) && p(S) && p(C) && S >= D && D >= C,
    p(D) && p(I) && !p(S) && !p(C) && D >= I,
    p(D) && p(I) && p(S) && !p(C) && D >= I && I >= S,
    p(D) && !p(I) && p(S) && !p(C) && D >= S,
    !p(D) && p(I) && p(S) && p(C) && C >= I && I >= S,
    !p(D) && p(I) && p(S) && p(C) && C >= S && S >= I,
    !p(D) && p(I) && p(S) && p(C) && I >= S && I >= C,
    !p(D) && !p(I) && p(S) && !p(C),
    !p(D) && !p(I) && p(S) && p(C) && C >= S,
    !p(D) && !p(I) && p(S) && p(C) && S >= C,
    p(D) && !p(I) && !p(S) && p(C) && D >= C,
    p(D) && p(I) && !p(S) && p(C) && D >= I && I >= C,
    p(D) && p(I) && p(S) && !p(C) && D >= S && S >= I,
    p(D) && !p(I) && p(S) && p(C) && D >= S && S >= C,
    p(D) && p(I) && !p(S) && p(C) && D >= C && C >= I,
    p(D) && !p(I) && p(S) && p(C) && D >= C && C >= S,
    !p(D) && p(I) && !p(S) && !p(C),
    !p(D) && p(I) && p(S) && !p(C) && I >= S,
    !p(D) && p(I) && !p(S) && p(C) && I >= C,
    p(D) && p(I) && !p(S) && p(C) && I >= C && C >= D,
    !p(D) && p(I) && p(S) && p(C) && I >= C && C >= S,
    p(D) && !p(I) && p(S) && !p(C) && S >= D,
    !p(D) && p(I) && p(S) && !p(C) && S >= I,
    p(D) && p(I) && p(S) && !p(C) && S >= D && D >= I,
    p(D) && p(I) && p(S) && !p(C) && S >= I && I >= D,
    !p(D) && p(I) && p(S) && p(C) && S >= I && I >= C,
    p(D) && !p(I) && p(S) && p(C) && S >= C && C >= D,
    !p(D) && p(I) && p(S) && p(C) && S >= C && C >= I,
    !p(D) && p(I) && !p(S) && p(C) && C >= I,
    p(D) && p(I) && !p(S) && p(C) && C >= D && D >= I,
    p(D) && !p(I) && p(S) && p(C) && C >= D && D >= S,
    p(D) && p(I) && !p(S) && p(C) && C >= I && I >= D,
    p(D) && !p(I) && p(S) && p(C) && C >= S && S >= D
  ];
  const i = rules.indexOf(true);
  return i >= 0 ? i + 1 : null;
}

/** Hitung hasil dari 24 jawaban. */
export function scoreDisc(answers: Answer[]): DiscResult {
  if (answers.length !== 24) throw new Error('Jawaban DISC harus 24 nomor.');
  const most: Record<string, number> = { D: 0, I: 0, S: 0, C: 0, '*': 0 };
  const least: Record<string, number> = { D: 0, I: 0, S: 0, C: 0, '*': 0 };
  answers.forEach(([p, k], i) => {
    const m = MAP[String(i + 1)];
    most[m.P[CHOICES.indexOf(p)]]++;
    least[m.K[CHOICES.indexOf(k)]]++;
  });
  const line1 = KEYS.map((k) => most[k]) as DiscResult['line1'];
  const line2 = KEYS.map((k) => least[k]) as DiscResult['line2'];
  const line3 = [0, 1, 2, 3].map((i) => line1[i] - line2[i]) as DiscResult['line3'];
  const graph1 = [0, 1, 2, 3].map((i) => lookupCount(T1, line1[i])[i]) as Graph;
  const graph2 = [0, 1, 2, 3].map((i) => lookupCount(T2, line2[i])[i]) as Graph;
  const graph3 = [0, 1, 2, 3].map((i) => lookupChange(line3[i])[i]) as Graph;
  return { line1, line2, line3, graph1, graph2, graph3, pattern1: classify(graph1), pattern2: classify(graph2), pattern3: classify(graph3) };
}

export const profileOf = (n: number | null): DiscProfile | null => (n ? PROFILES[n - 1] ?? null : null);

/** Ubah satu baris jawaban sheet (48 sel huruf A–D) jadi 24 pasangan; null bila ada yang kosong/tidak valid. */
export function parseAnswers(cells: string[]): Answer[] | null {
  if (cells.length < 48) return null;
  const out: Answer[] = [];
  for (let i = 0; i < 24; i++) {
    const p = cells[2 * i].trim().toUpperCase();
    const k = cells[2 * i + 1].trim().toUpperCase();
    if (!CHOICES.includes(p as Choice) || !CHOICES.includes(k as Choice)) return null;
    out.push([p as Choice, k as Choice]);
  }
  return out;
}
