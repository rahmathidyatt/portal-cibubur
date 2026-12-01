/**
 * BC ulang tahun: kata-kata (English), pencocokan foto dari nama file, aturan hapus otomatis.
 * Bagian ini murni (tanpa DOM) supaya bisa dites.
 */
import type { AgentBirthday } from './birthdays';

export const BC_HASHTAGS = '#BrightonRealEstate #MimpiJadiNyata';
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Suzan (OTFC)" → "Suzan". */
export function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name.trim();
}

/** Tanggal kartu dalam English, mis. "1 Dec 2026" dari "2026-12-01". */
export function cardDate(isoDay: string): string {
  const [y, m, d] = isoDay.split('-').map(Number);
  return `${d} ${MONTHS_EN[m - 1]} ${y}`;
}

/** Caption BC: selalu English. */
export function bcCaption(name: string, wishEn: string): string {
  const wish = wishEn.trim();
  return [`Happy Birthday ${name.trim()} 🥳🥳🥳`, wish, '', BC_HASHTAGS].filter((l, i) => l !== '' || i === 2).join('\n');
}

/**
 * Cocokkan file foto ke kode agen: nama file dipecah per huruf/angka, potongan yang sama dengan
 * kode agen (tanpa beda besar-kecil huruf) dianggap cocok. Satu file hanya untuk satu agen.
 */
export function matchPhotoFiles(fileNames: string[], codes: string[]): { matched: Map<string, number>; unmatched: number[] } {
  const known = new Map(codes.map((c) => [c.toUpperCase(), c]));
  const matched = new Map<string, number>();
  const unmatched: number[] = [];
  fileNames.forEach((fileName, i) => {
    const base = fileName.replace(/\.[^.]+$/, '');
    const tokens = base.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
    const hit = tokens.map((t) => known.get(t)).find((c): c is string => !!c && !matched.has(c));
    if (hit) matched.set(hit, i);
    else unmatched.push(i);
  });
  return { matched, unmatched };
}

/**
 * Foto yang dihapus otomatis: agen yang bulan ulang tahunnya sudah lewat
 * (bukan bulan ini dan bukan bulan depan, supaya foto bulan depan bisa disiapkan lebih awal),
 * atau agen yang sudah tidak ada di data.
 */
export function photosToDelete(photoCodes: string[], birthdays: AgentBirthday[], currentMonth: number): string[] {
  const nextMonth = (currentMonth % 12) + 1;
  const monthOf = new Map(birthdays.map((b) => [b.code.toUpperCase(), b.month]));
  return photoCodes.filter((code) => {
    const m = monthOf.get(code.toUpperCase());
    return m === undefined || (m !== currentMonth && m !== nextMonth);
  });
}

/** Pecah teks menjadi baris dengan lebar maksimum (pengukur lebar disuntikkan). */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number, maxLines = 6): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (measure(next) <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[.,;:!?]?$/, '')}…`;
    return kept;
  }
  return lines;
}
