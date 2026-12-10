/**
 * Pembaca tabel HTML dari ekspor sistem Brighton (file .xls yang sebenarnya berisi <table>).
 * Tanpa DOM supaya bisa dipakai di browser maupun di tes Node.
 * colspan dibentangkan: nilai di kolom pertama, kolom sisanya string kosong,
 * sehingga posisi kolom tetap sejajar dengan baris judul.
 */

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

const clean = (html: string) =>
  decodeEntities(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();

/** Semua baris dari semua tabel di dokumen, sebagai array teks sel. */
export function parseHtmlRows(html: string): string[][] {
  const rows: string[][] = [];
  for (const tr of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const row: string[] = [];
    for (const cell of tr[1].matchAll(/<t([hd])\b([^>]*)>([\s\S]*?)<\/t\1>/gi)) {
      const span = Number(/colspan\s*=\s*["']?(\d+)/i.exec(cell[2])?.[1] ?? 1);
      row.push(clean(cell[3]));
      for (let i = 1; i < span; i++) row.push('');
    }
    rows.push(row);
  }
  return rows;
}

/** Tampak seperti file ekspor HTML (bukan .xlsx biner)? */
export const looksLikeHtml = (text: string) => /<table\b/i.test(text.slice(0, 4000));
