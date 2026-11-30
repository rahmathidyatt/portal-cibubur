/** Fitur aksesibilitas halaman publik. Setiap fitur = satu kelas di <html> (a11y-<id>). */
export const A11Y_FEATURES = [
  { id: 'motor', label: 'Gangguan Motorik', hint: 'Kursor besar, fokus tebal, animasi dihentikan' },
  { id: 'dyslexia', label: 'Dysleksia', hint: 'Huruf mudah dibaca, jarak huruf & baris lebar' },
  { id: 'bigtext', label: 'Teks Besar', hint: 'Semua tulisan diperbesar' },
  { id: 'contrast', label: 'Kontras Tinggi', hint: 'Warna lebih tegas' },
  { id: 'mono', label: 'Buta Warna', hint: 'Tampilan hitam-putih' },
  { id: 'links', label: 'Highlight Tautan', hint: 'Tautan & tombol ditandai kuning' },
  { id: 'guide', label: 'Panduan Baca', hint: 'Garis bantu baca mengikuti kursor/jari' },
  { id: 'voice', label: 'Mode Suara', hint: 'Klik tulisan untuk dibacakan' }
] as const;

export type A11yFeature = (typeof A11Y_FEATURES)[number]['id'];

export const A11Y_STORAGE_KEY = 'portal-cibubur:a11y';
const IDS = new Set<string>(A11Y_FEATURES.map((f) => f.id));

/** Baca pilihan tersimpan; nilai rusak/asing diabaikan. */
export function parseA11y(raw: string | null): A11yFeature[] {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return [...new Set(list.filter((v): v is A11yFeature => typeof v === 'string' && IDS.has(v)))];
  } catch {
    return [];
  }
}

/** Pasang/lepas kelas a11y-* di <html>. */
export function applyA11yClasses(root: HTMLElement, active: readonly A11yFeature[]): void {
  for (const f of A11Y_FEATURES) root.classList.toggle(`a11y-${f.id}`, active.includes(f.id));
}

/** Teks yang dibacakan Mode Suara: dirapikan & dibatasi supaya tidak terlalu panjang. */
export function speakableText(raw: string, max = 400): string {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf(' '));
  return `${cut.slice(0, stop > max * 0.5 ? stop + 1 : max).trim()}…`;
}
