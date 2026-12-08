/**
 * Edit Word (.docx) di perangkat: teks per paragraf & cari-ganti, format asli (font, ukuran, tebal,
 * tabel, gambar, header/footer) tetap. Hanya isi <w:t> yang diubah; bagian yang tidak diubah tetap
 * di run aslinya, sehingga format per kata tetap terjaga.
 */

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

// ---------- logika murni (diuji) ----------

/**
 * Ganti teks [from, to) pada gabungan teks beberapa run dengan `insert`.
 * Teks sisipan masuk ke run tempat perubahan dimulai, sehingga ikut format kata di sekitarnya.
 */
export function spliceRuns(runs: string[], from: number, to: number, insert: string): string[] {
  if (runs.length === 0) return [insert];
  const out = [...runs];
  // Run penerima sisipan: run yang memuat karakter di `from`; untuk sisipan murni di batas run,
  // run sebelum batas (melanjutkan kata sebelumnya), kecuali di awal teks.
  let target = out.length - 1;
  let pos = 0;
  for (let i = 0; i < out.length; i++) {
    const start = pos;
    const end = pos + out[i].length;
    const hit = to > from ? from < end : from <= end && (from > start || from === 0);
    if (hit) {
      target = i;
      break;
    }
    pos = end;
  }
  let insertAt = 0;
  pos = 0;
  for (let i = 0; i < out.length; i++) {
    const len = out[i].length;
    if (i === target) insertAt = Math.min(Math.max(from - pos, 0), len);
    const a = Math.max(from, pos);
    const b = Math.min(to, pos + len);
    if (a < b) out[i] = out[i].slice(0, a - pos) + out[i].slice(b - pos);
    pos += len;
  }
  out[target] = out[target].slice(0, insertAt) + insert + out[target].slice(insertAt);
  return out;
}

/** Ubah gabungan teks run dari `oldText` menjadi `newText` dengan perubahan sekecil mungkin. */
export function editRuns(runs: string[], newText: string): string[] {
  const old = runs.join('');
  if (old === newText) return runs;
  let p = 0;
  while (p < old.length && p < newText.length && old[p] === newText[p]) p++;
  let s = 0;
  while (s < old.length - p && s < newText.length - p && old[old.length - 1 - s] === newText[newText.length - 1 - s]) s++;
  let to = old.length - s;
  let insert = newText.slice(p, newText.length - s);
  // Sisipan/hapusan murni bisa digeser ke kiri tanpa mengubah hasil; pilih posisi di batas run
  // supaya kata baru ikut format kata sebelumnya (mis. "Budi" tebal → "Budi Santoso" tebal).
  if (p === to || insert === '') {
    const ends = new Set<number>();
    runs.reduce((acc, r) => (ends.add(acc + r.length), acc + r.length), 0);
    for (let k = 0; k <= p && !ends.has(p - k); k++) {
      const q = p - k - 1;
      if (q < 0) break;
      const fits = insert ? old[q] === insert[insert.length - 1 - (k % insert.length)] : old[q] === old[to - 1 - k];
      if (!fits) break;
      if (ends.has(q)) {
        // Geser k+1 langkah.
        const shift = k + 1;
        if (insert) {
          insert = old.slice(p - shift, p) + insert;
          insert = insert.slice(0, insert.length - shift);
        }
        return spliceRuns(runs, p - shift, to - shift, insert);
      }
    }
  }
  return spliceRuns(runs, p, to, insert);
}

/** Semua posisi `find` di `text` (tanpa tumpang tindih). */
export function findAll(text: string, find: string, caseSensitive: boolean): number[] {
  if (!find) return [];
  const hay = caseSensitive ? text : text.toLocaleLowerCase('id-ID');
  const needle = caseSensitive ? find : find.toLocaleLowerCase('id-ID');
  const out: number[] = [];
  for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) out.push(i);
  return out;
}

/** Ganti semua `find` dengan `replace` pada run; mengembalikan run baru + jumlah penggantian. */
export function replaceInRuns(runs: string[], find: string, replace: string, caseSensitive: boolean): { runs: string[]; count: number } {
  const hits = findAll(runs.join(''), find, caseSensitive);
  let out = runs;
  for (let i = hits.length - 1; i >= 0; i--) out = spliceRuns(out, hits[i], hits[i] + find.length, replace);
  return { runs: out, count: hits.length };
}

export function editedDocxName(name: string): string {
  return `${name.replace(/\.docx$/i, '').trim() || 'dokumen'}-edit.docx`;
}

// ---------- dokumen ----------

export interface DocxParagraph {
  id: string;
  part: string;
  /** 'isi' | 'tabel' | 'header' | 'footer' */
  where: 'isi' | 'tabel' | 'header' | 'footer';
  text: string;
  bold: boolean;
  /** Ukuran font (pt) run pertama, kalau ada. */
  size: number | null;
  heading: boolean;
  nodes: Element[];
}

export interface DocxDoc {
  zip: import('jszip');
  parts: Map<string, Document>;
  paragraphs: DocxParagraph[];
}

const partOrder = (p: string) => (p === 'word/document.xml' ? 0 : p.includes('header') ? 1 : 2);

export async function openDocx(bytes: ArrayBuffer): Promise<DocxDoc> {
  const JSZip = (await import('jszip')).default;
  let zip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error('File ini bukan dokumen Word (.docx) yang valid.');
  }
  const names = Object.keys(zip.files)
    .filter((n) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n))
    .sort((a, b) => partOrder(a) - partOrder(b) || a.localeCompare(b));
  if (!names.includes('word/document.xml')) throw new Error('File ini bukan dokumen Word (.docx) yang valid.');
  const parts = new Map<string, Document>();
  const paragraphs: DocxParagraph[] = [];
  for (const part of names) {
    const xml = new DOMParser().parseFromString(await zip.file(part)!.async('string'), 'application/xml');
    if (xml.getElementsByTagName('parsererror').length) throw new Error('Isi dokumen Word rusak.');
    parts.set(part, xml);
    const ps = Array.from(xml.getElementsByTagNameNS(W_NS, 'p'));
    ps.forEach((p, i) => {
      // Hanya teks milik paragraf ini (bukan paragraf di dalam kotak teks bersarang).
      const nodes = Array.from(p.getElementsByTagNameNS(W_NS, 't')).filter((t) => closestW(t, 'p') === p);
      const text = nodes.map((n) => n.textContent ?? '').join('');
      if (!text.trim()) return;
      const firstRun = closestW(nodes[0], 'r');
      const rPr = firstRun?.getElementsByTagNameNS(W_NS, 'rPr')[0];
      const sz = rPr?.getElementsByTagNameNS(W_NS, 'sz')[0]?.getAttributeNS(W_NS, 'val');
      const style = p.getElementsByTagNameNS(W_NS, 'pStyle')[0]?.getAttributeNS(W_NS, 'val') ?? '';
      paragraphs.push({
        id: `${part}#${i}`,
        part,
        where: part.includes('header') ? 'header' : part.includes('footer') ? 'footer' : closestW(p, 'tc') ? 'tabel' : 'isi',
        text,
        bold: Boolean(rPr?.getElementsByTagNameNS(W_NS, 'b')[0]),
        size: sz ? Number(sz) / 2 : null,
        heading: /heading|judul|title/i.test(style),
        nodes
      });
    });
  }
  if (paragraphs.length === 0) throw new Error('Dokumen ini tidak berisi teks yang bisa diedit (mungkin berupa gambar).');
  return { zip, parts, paragraphs };
}

function closestW(el: Element | undefined, local: string): Element | null {
  for (let n = el?.parentElement ?? null; n; n = n.parentElement) if (n.namespaceURI === W_NS && n.localName === local) return n;
  return null;
}

/** Tulis teks baru ke node <w:t> paragraf. */
export function writeParagraph(p: DocxParagraph, runs: string[]) {
  p.nodes.forEach((n, i) => {
    n.textContent = runs[i] ?? '';
    if (/^\s|\s$/.test(n.textContent)) n.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
  });
  p.text = runs.join('');
}

export const runsOf = (p: DocxParagraph) => p.nodes.map((n) => n.textContent ?? '');

export async function saveDocx(doc: DocxDoc): Promise<Blob> {
  const ser = new XMLSerializer();
  for (const [part, xml] of doc.parts) doc.zip.file(part, ser.serializeToString(xml));
  return doc.zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE'
  });
}
