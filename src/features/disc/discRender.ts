/** Gambar hasil DISC (A4) mengikuti tata letak "Personality System Graph Page" dari Software DISC. */
import { profileOf, type DiscResult, type Graph } from './discCalc';

export interface DiscSheet {
  name: string;
  age: string;
  gender: string;
  testDate: string;
  result: DiscResult;
}

const W = 1240;
const H = 1754;
const FONT = 'Arial, Helvetica, sans-serif';
const INK = '#111111';
const LINE = '#1f4e9c';
const UNDEFINED = 'Pola tidak terdefinisi';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawGraph(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, values: Graph, head: [string, string]) {
  // Judul grafik
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, 56);
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(head[0], x + w / 2, y + 24);
  ctx.fillText(head[1], x + w / 2, y + 44);

  const top = y + 70;
  ctx.strokeRect(x, top, w, h);
  const left = x + 58;
  const right = x + w - 22;
  const gTop = top + 24;
  const gBottom = top + h - 24;
  const yOf = (v: number) => gTop + ((8 - v) / 16) * (gBottom - gTop);
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'right';
  for (let v = 8; v >= -8; v -= 2) {
    const yy = yOf(v);
    ctx.strokeStyle = '#8a8a8a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, yy);
    ctx.lineTo(right, yy);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(v.toFixed(1), left - 8, yy + 5);
  }
  ctx.beginPath();
  ctx.moveTo(left, gTop);
  ctx.lineTo(left, gBottom);
  ctx.stroke();
  const step = (right - left) / 4;
  const xs = [0, 1, 2, 3].map((i) => left + step * (i + 0.5));
  ctx.textAlign = 'center';
  ctx.font = `12px ${FONT}`;
  ['D', 'I', 'S', 'C'].forEach((l, i) => ctx.fillText(l, xs[i], yOf(0) + 18));
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  values.forEach((v, i) => (i ? ctx.lineTo(xs[i], yOf(v)) : ctx.moveTo(xs[i], yOf(v))));
  ctx.stroke();
  ctx.fillStyle = LINE;
  values.forEach((v, i) => {
    const cx = xs[i];
    const cy = yOf(v);
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
    ctx.fill();
  });
}

function drawTraits(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, heading: string, pattern: number | null): number {
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `bold 19px "Times New Roman", Times, serif`;
  ctx.fillText(heading, x, y);
  const tw = ctx.measureText(heading).width;
  ctx.fillRect(x, y + 3, tw, 1.5);
  const p = profileOf(pattern);
  ctx.font = `16px "Times New Roman", Times, serif`;
  const lines = (p ? [p.title, ...p.traits] : [UNDEFINED]).flatMap((t) => wrap(ctx, t, w));
  lines.forEach((t, i) => ctx.fillText(t, x, y + 24 + i * 19));
  return y + 24 + lines.length * 19;
}

function drawBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, heading: string, text: string): number {
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `bold 19px "Times New Roman", Times, serif`;
  ctx.fillText(heading, x + 14, y);
  ctx.font = `15px "Times New Roman", Times, serif`;
  const lines = wrap(ctx, text, w - 20);
  const boxTop = y + 8;
  const boxH = Math.max(70, lines.length * 20 + 16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, boxTop, w, boxH);
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 4, boxTop + 4, w - 8, boxH - 8);
  lines.forEach((l, i) => ctx.fillText(l, x + 10, boxTop + 22 + i * 20));
  return boxTop + boxH;
}

export function renderDisc(d: DiscSheet): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';

  // Judul
  ctx.textAlign = 'center';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('D I S C', W / 2, 92);
  ctx.font = `bold italic 17px ${FONT}`;
  ctx.fillText('Personality System Graph Page', W / 2, 118);

  // Identitas
  const ix = 330;
  const rows: [string, string][] = [
    ['Name', d.name],
    ['Age', d.age],
    ['Gender', d.gender],
    ['Tgl. Tes', d.testDate]
  ];
  ctx.textAlign = 'left';
  rows.forEach(([k, v], i) => {
    const y = 168 + i * 26;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(k, ix, y);
    ctx.fillText(':', ix + 110, y);
    ctx.font = `16px ${FONT}`;
    ctx.fillText(v || '-', ix + 135, y);
  });

  // Tabel Line
  const r = d.result;
  const tx = 330;
  const ty = 280;
  const cw = [70, 66, 66, 66, 66, 66, 66];
  const rh = 28;
  const head = ['Line', 'D', 'I', 'S', 'C', '*', 'tot'];
  const body: (string | null)[][] = [
    ['1', ...r.line1.map(String), String(r.line1.reduce((a, b) => a + b, 0))],
    ['2', ...r.line2.map(String), String(r.line2.reduce((a, b) => a + b, 0))],
    ['3', ...r.line3.map(String), null, null]
  ];
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  [head, ...body].forEach((row, ri) => {
    let x = tx;
    row.forEach((cell, ci) => {
      const y = ty + ri * rh;
      if (cell === null) {
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(x, y, cw[ci], rh);
      }
      ctx.strokeRect(x, y, cw[ci], rh);
      ctx.fillStyle = ri > 0 && ri < 3 && ci === 6 ? '#dc2626' : INK;
      ctx.font = `${ri === 0 || ci === 0 || ci === 6 ? 'bold ' : ''}17px ${FONT}`;
      ctx.textAlign = 'center';
      if (cell !== null) ctx.fillText(cell, x + cw[ci] / 2, y + 20);
      x += cw[ci];
    });
  });

  // Tiga grafik
  const gw = 300;
  const gap = 18;
  const gx = (W - (gw * 3 + gap * 2)) / 2;
  const gy = 410;
  drawGraph(ctx, gx, gy, gw, 400, r.graph1, ['GRAPH 1 MOST', 'Mask Public Self']);
  drawGraph(ctx, gx + gw + gap, gy, gw, 400, r.graph2, ['GRAPH 2 LEAST', 'Core Private Self']);
  drawGraph(ctx, gx + (gw + gap) * 2, gy, gw, 400, r.graph3, ['GRAPH 3 CHANGE', 'Mirror Perceived Self']);

  // Gambaran karakter: tiap daftar di bawah grafiknya masing-masing.
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('Gambaran Karakter', W / 2, 915);
  const cols = [gx, gx + gw + gap, gx + (gw + gap) * 2];
  const e3 = Math.max(
    drawTraits(ctx, cols[0], 950, gw, 'Mask Public Self', r.pattern1),
    drawTraits(ctx, cols[1], 950, gw, 'Core Private Self', r.pattern2),
    drawTraits(ctx, cols[2], 950, gw, 'Mirror Perceived Self', r.pattern3)
  );

  // Deskripsi & Job Match mengikuti Mirror Perceived Self (Graph 3), sama seperti Software DISC.
  const p3 = profileOf(r.pattern3);
  const lx = gx;
  const bw = gw * 3 + gap * 2;
  const b1 = drawBox(ctx, lx, e3 + 40, bw, 'Deskripsi Kepribadian', p3?.desc ?? UNDEFINED);
  drawBox(ctx, lx, b1 + 44, bw, 'Job Match :', p3?.job ?? UNDEFINED);
  return c;
}

/** PDF A4 berisi gambar hasil. */
export async function discPdf(canvas: HTMLCanvasElement): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const png = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat PDF.'))), 'image/png'));
  const img = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
  const page = doc.addPage([595.28, 841.89]);
  page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
