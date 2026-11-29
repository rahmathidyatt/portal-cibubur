/**
 * Pose maskot "Si O" (tombol pembuka chat Epigram): huruf O kuning dari logo Brighton yang hidup,
 * digambar sebagai pixel art (petak 4 px). viewBox 0 0 140 125.
 * Kelas lg/tw/ts/ey/br/zz/bob/str dianimasikan di SiO.tsx.
 */

const U = 4;
const K = '#2a1a08';
const Y = '#F5B800';
const YD = '#d99a00';
const CR = '#FFF4D6';
const PK = '#F4A3B4';
const W = '#ffffff';

type Cell = [number, number];

/** Satu petak (atau beberapa petak berjajar) dalam koordinat grid. */
const box = (x: number, y: number, w: number, h: number, fill: string) =>
  `<rect x="${x * U}" y="${y * U}" width="${w * U}" height="${h * U}" fill="${fill}"/>`;

/** Kumpulan petak satu warna, digabung per baris supaya ringkas. */
function cells(list: Cell[], fill: string): string {
  const rows = new Map<number, number[]>();
  for (const [x, y] of list) rows.set(y, [...(rows.get(y) ?? []), x]);
  let out = '';
  for (const [y, xs] of rows) {
    const sorted = [...new Set(xs)].sort((a, b) => a - b);
    let start = sorted[0];
    let prev = start;
    for (const x of [...sorted.slice(1), Infinity]) {
      if (x === prev + 1) {
        prev = x;
        continue;
      }
      out += box(start, y, prev - start + 1, 1, fill);
      start = prev = x;
    }
  }
  return out;
}

/** Cincin O: kuning bergaris tepi gelap, lubang krem di dalam. Koordinat grid (bisa pecahan). */
function ring(cx: number, cy: number, r: number, hx: number, hr: number): string {
  const inDisc = (x: number, y: number, ox: number, rr: number) => (x + 0.5 - ox) ** 2 + (y + 0.5 - cy) ** 2 <= rr * rr - 0.6 * rr;
  const solid = (x: number, y: number) => inDisc(x, y, cx, r) && !inDisc(x, y, hx, hr);
  const edge: Cell[] = [];
  const body: Cell[] = [];
  const shade: Cell[] = [];
  const hole: Cell[] = [];
  for (let y = Math.floor(cy - r) - 1; y <= cy + r + 1; y++) {
    for (let x = Math.floor(cx - r) - 1; x <= cx + r + 1; x++) {
      if (!inDisc(x, y, cx, r)) continue;
      if (!solid(x, y)) {
        hole.push([x, y]);
        continue;
      }
      // Tepi = petak kuning yang bersebelahan dengan luar atau lubang (garis 1 petak yang rapi).
      const nearGap = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !solid(x + dx, y + dy));
      if (nearGap) edge.push([x, y]);
      else if (y + 0.5 > cy + r * 0.45) shade.push([x, y]);
      else body.push([x, y]);
    }
  }
  return cells(body, Y) + cells(shade, YD) + cells(hole, CR) + cells(edge, K);
}

/** Mata 2×3 petak dengan kilau putih; dikelompokkan supaya bisa berkedip. */
const eyes = (a: number, b: number, y: number) =>
  `<g class="ey">${box(a, y, 2, 3, K)}${box(b, y, 2, 3, K)}${box(a + 1, y, 1, 1, W)}${box(b + 1, y, 1, 1, W)}</g>`;
/** Mata terpejam: garis lengkung kecil. */
const closed = (a: number, b: number, y: number) =>
  cells([[a, y], [a + 1, y + 1], [a + 2, y + 1], [a + 3, y], [b, y], [b + 1, y + 1], [b + 2, y + 1], [b + 3, y]], K);
const cheeks = (a: number, b: number, y: number) => box(a, y, 2, 1, PK) + box(b, y, 2, 1, PK);
const smile = (x: number, y: number) => cells([[x - 2, y], [x - 1, y + 1], [x, y + 1], [x + 1, y + 1], [x + 2, y]], K);
const group = (cls: string, inner: string) => `<g class="${cls}">${inner}</g>`;
/** Kaki: batang 2 petak, sepatu 3 petak. */
const leg = (x: number, y: number, h: number, cls = '') => group(cls, box(x, y, 2, h, K) + box(x, y + h - 1, 3, 1, K));

export type SiOPose = 'walk' | 'front' | 'sit' | 'sleep' | 'stretch';

const PIX = (inner: string) => `<g shape-rendering="crispEdges">${inner}</g>`;

export const SIO_POSES: Record<SiOPose, string> = {
  // Berjalan ke kanan (dibalik untuk ke kiri): kaki & lengan berayun, badan naik-turun.
  walk: PIX(`${leg(14, 22, 7, 'lg b')}${leg(19, 22, 7, 'lg')}
${group('bob', `${group('tw', cells([[9, 16], [8, 17], [7, 18], [7, 19], [7, 20], [8, 21]], K))}
${ring(17.5, 14.5, 9.5, 18.5, 5.4)}
${eyes(16, 20, 12)}${cheeks(15, 22, 16)}${smile(19, 16)}
${group('tw', cells([[26, 15], [27, 16], [28, 17], [28, 18], [28, 19], [27, 20]], K))}`)}`),
  // Berhenti & menghadap kamera, berkedip.
  front: PIX(`${leg(14, 22, 7)}${leg(19, 22, 7)}
${group('ts', cells([[8, 15], [7, 16], [6, 17], [6, 18], [6, 19], [6, 20]], K))}${group('ts', cells([[27, 15], [28, 16], [29, 17], [29, 18], [29, 19], [29, 20]], K))}
${ring(17.5, 14.5, 9.5, 17.5, 5.4)}
${eyes(15, 19, 12)}${cheeks(13, 21, 16)}${smile(17, 16)}`),
  // Duduk: badan lebih rendah, kaki selonjor ke depan, tangan di lutut.
  sit: PIX(`${cells([[10, 19], [9, 20], [8, 21], [8, 22], [9, 23], [10, 24]], K)}${cells([[25, 19], [26, 20], [27, 21], [27, 22], [26, 23], [25, 24]], K)}
${ring(17.5, 18, 9, 18, 5.2)}
${eyes(16, 19, 16)}${cheeks(14, 21, 19)}${smile(18, 19)}
${box(9, 25, 7, 2, K)}${box(19, 25, 7, 2, K)}`),
  // Tidur (jam istirahat): rebah rendah, bernapas, "z" melayang.
  sleep: PIX(`${box(12, 27, 4, 2, K)}${box(19, 27, 4, 2, K)}
${group('br', `${ring(17.5, 20, 8.5, 17.5, 5)}
${closed(14, 18, 19)}${cheeks(13, 21, 21)}${box(17, 22, 2, 1, K)}`)}
${group('zz', cells([[25, 8], [26, 8], [27, 8], [28, 8], [27, 9], [26, 10], [25, 11], [26, 11], [27, 11], [28, 11]], '#b38600'))}
${group('zz d', cells([[29, 3], [30, 3], [31, 3], [30, 4], [29, 5], [30, 5], [31, 5]], '#b38600'))}`),
  // Menggeliat saat dibangunkan: lengan ke atas, menguap.
  stretch: PIX(group('str', `${leg(14, 22, 8)}${leg(19, 22, 8)}
${cells([[11, 9], [10, 8], [10, 7], [10, 6], [10, 5], [11, 4], [11, 3]], K)}${cells([[24, 9], [25, 8], [25, 7], [25, 6], [25, 5], [24, 4], [24, 3]], K)}
${ring(17.5, 14.5, 9.5, 17.5, 5.4)}
${closed(14, 18, 13)}${cheeks(13, 21, 15)}${box(17, 15, 2, 2, K)}${box(17, 16, 2, 1, PK)}`))
};
