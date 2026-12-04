/* Gambar pixel art Kantor, port 1:1 dari pratinjau yang disetujui. */
import { MENU_BY_ID, GROUP_COLOR, GROUP_TINT } from './menus';
import { T, tileIndex, type OfficeMap, type OfficeObj } from './office';
import { shade, type Office, type Person } from './engine';

const Y = '#F5B800';
const YD = '#d99a00';
const K = '#2a1a08';

type Ctx = CanvasRenderingContext2D;
let C: Ctx;
const R = (x: number, y: number, w: number, h: number, c: string) => {
  C.fillStyle = c;
  C.fillRect(Math.round(x), Math.round(y), w, h);
};

function floorTile(type: string, x: number, y: number) {
  const px = x * T;
  const py = y * T;
  if (type === 'wood') {
    R(px, py, 16, 16, '#d9ba8f');
    R(px, py + 7, 16, 1, '#caa77c');
    R(px, py + 15, 16, 1, '#caa77c');
    const a = (x * 3 + y * 5) % 16;
    R(px + a, py, 1, 7, '#caa77c');
    R(px + ((a + 8) % 16), py + 8, 1, 7, '#caa77c');
    if ((x * 7 + y * 3) % 5 === 0) R(px + 3, py + 3, 3, 1, '#e3c79f');
  } else if (type === 'tile') {
    R(px, py, 16, 16, '#efeae0');
    R(px, py, 8, 8, '#e4ddcf');
    R(px + 8, py + 8, 8, 8, '#e4ddcf');
    R(px, py + 15, 16, 1, '#d8d0bf');
    R(px + 15, py, 1, 16, '#d8d0bf');
  } else if (type === 'lobby') {
    R(px, py, 16, 16, '#ebe6dc');
    R(px, py + 15, 16, 1, '#dcd5c8');
    R(px + 15, py, 1, 16, '#dcd5c8');
    if ((x + y) % 3 === 0) R(px + 4, py + 4, 2, 1, '#f6f2ea');
  } else if (type === 'carpet') {
    R(px, py, 16, 16, '#7f93a6');
    if ((x + y) % 2) R(px + 2, py + 2, 1, 1, '#8ea1b3');
    R(px + 9, py + 10, 1, 1, '#72879a');
  } else if (type === 'green') {
    R(px, py, 16, 16, '#a9c9a4');
    R(px + 3, py + 3, 1, 1, '#b8d4b3');
    R(px + 11, py + 10, 1, 1, '#98ba93');
  } else if (type === 'mat') {
    R(px, py, 16, 16, '#5b4636');
    R(px + 2, py + 3, 12, 1, '#6c5543');
    R(px + 2, py + 8, 12, 1, '#6c5543');
    R(px + 2, py + 12, 12, 1, '#6c5543');
  }
}

function wallTile(m: OfficeMap, x: number, y: number, t: number) {
  const px = x * T;
  const py = y * T;
  const below = y + 1 < m.H ? m.wall[tileIndex(m, x, y + 1)] : 1;
  const belowFloor = y + 1 < m.H && m.floor[tileIndex(m, x, y + 1)];
  if (t === 2) {
    const f = m.floor[tileIndex(m, x, y)];
    if (f) floorTile(f, x, y);
    C.fillStyle = 'rgba(170,215,235,.55)';
    C.fillRect(px, py, 16, 16);
    if (below === 2) {
      R(px + 6, py, 4, 16, '#8aa1b3');
      R(px + 7, py, 1, 16, '#c8dbe6');
    } else {
      R(px, py + 11, 16, 3, '#8aa1b3');
      R(px, py + 11, 16, 1, '#c8dbe6');
      R(px + 3, py + 2, 1, 6, 'rgba(255,255,255,.7)');
      R(px + 5, py + 2, 1, 3, 'rgba(255,255,255,.7)');
    }
    return;
  }
  if (!below && belowFloor) {
    R(px, py, 16, 5, '#474b58');
    R(px, py, 16, 1, '#5c6170');
    R(px, py + 5, 16, 9, '#efe9df');
    R(px, py + 5, 16, 1, '#fbf8f2');
    R(px, py + 13, 16, 3, '#cfc5b3');
  } else {
    R(px, py, 16, 16, '#474b58');
    R(px, py, 16, 1, '#5c6170');
  }
}

function drawBgObj(o: OfficeObj) {
  const px = o.x * T;
  const py = o.y * T;
  switch (o.type) {
    case 'rug':
      R(px + 2, py + 2, o.w * T - 4, o.h * T - 4, '#c7b89f');
      R(px + 4, py + 4, o.w * T - 8, o.h * T - 8, '#d8cbb3');
      for (let i = 0; i < o.w * T - 12; i += 6) R(px + 6 + i, py + 6, 2, o.h * T - 12, 'rgba(160,140,110,.18)');
      break;
    case 'sajadah':
      R(px + 2, py + 1, 12, 30, '#166534');
      R(px + 3, py + 2, 10, 28, '#15803d');
      R(px + 4, py + 3, 8, 1, '#facc15');
      R(px + 4, py + 28, 8, 1, '#facc15');
      R(px + 6, py + 5, 4, 4, '#facc15');
      R(px + 7, py + 6, 2, 2, '#15803d');
      break;
    case 'doormat':
      R(px + 1, py + 3, o.w * T - 2, o.h * T - 6, '#7c5c45');
      R(px + 3, py + 5, o.w * T - 6, o.h * T - 10, '#8f6c52');
      break;
  }
}

/** Lapisan latar (lantai, zona, dinding) digambar sekali. */
export function drawBackground(m: OfficeMap): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = m.W * T;
  layer.height = m.H * T;
  C = layer.getContext('2d')!;
  R(0, 0, m.W * T, m.H * T, '#1b1f2a');
  for (let y = 0; y < m.H; y++)
    for (let x = 0; x < m.W; x++) {
      const f = m.floor[tileIndex(m, x, y)];
      if (f) floorTile(f, x, y);
    }
  for (const z of m.zones) {
    C.fillStyle = GROUP_TINT[z.group];
    C.fillRect(z.x * T + 2, z.y * T + 2, z.w * T - 4, z.h * T - 4);
    C.strokeStyle = GROUP_COLOR[z.group] + '55';
    C.setLineDash([3, 3]);
    C.strokeRect(z.x * T + 2.5, z.y * T + 2.5, z.w * T - 5, z.h * T - 5);
    C.setLineDash([]);
  }
  for (const b of m.bgs) drawBgObj(b);
  for (let y = 0; y < m.H; y++)
    for (let x = 0; x < m.W; x++) {
      const t = m.wall[tileIndex(m, x, y)];
      if (t) wallTile(m, x, y, t);
    }
  return layer;
}

function drawMount(o: OfficeObj, nowMs: number) {
  const px = o.x * T;
  const py = o.y * T;
  const w = o.w * T;
  switch (o.type) {
    case 'whiteboard':
      R(px + 1, py, w - 2, 15, '#8f98a3');
      R(px + 2, py + 1, w - 4, 12, '#fdfdfb');
      R(px + 5, py + 3, 14, 1, '#2563eb');
      R(px + 5, py + 5, 20, 1, '#2563eb');
      R(px + 5, py + 7, 11, 1, '#2563eb');
      R(px + 5, py + 10, 8, 1, '#dc2626');
      R(px + 32, py + 10, 3, 2, '#16a34a');
      R(px + 36, py + 7, 3, 5, '#16a34a');
      R(px + 40, py + 5, 3, 7, '#16a34a');
      R(px + 31, py + 11, 14, 1, '#64748b');
      R(px + w - 30, py + 3, 6, 5, '#fde047');
      R(px + w - 22, py + 3, 6, 5, '#f9a8d4');
      R(px + w - 14, py + 3, 6, 5, '#86efac');
      R(px + w - 26, py + 9, 6, 4, '#93c5fd');
      R(px + w - 18, py + 9, 6, 4, '#fde047');
      R(px + 3, py + 13, w - 6, 2, '#64748b');
      R(px + 8, py + 13, 4, 1, '#dc2626');
      R(px + 14, py + 13, 4, 1, '#2563eb');
      break;
    case 'clock': {
      R(px + 3, py + 2, 10, 10, '#334155');
      R(px + 4, py + 3, 8, 8, '#fff');
      R(px + 7, py + 3, 2, 1, '#94a3b8');
      const d = new Date(nowMs + 7 * 3600e3);
      const mi = d.getUTCMinutes();
      const h = (d.getUTCHours() % 12) + mi / 60;
      const cx = px + 8;
      const cy = py + 7;
      const ah = (h / 12) * Math.PI * 2;
      const am = (mi / 60) * Math.PI * 2;
      for (let r = 0; r <= 2; r++) R(cx + Math.round(Math.sin(ah) * r) - 1, cy - Math.round(Math.cos(ah) * r) - 1, 1, 1, '#0f172a');
      for (let r = 0; r <= 3; r++) R(cx + Math.round(Math.sin(am) * r) - 1, cy - Math.round(Math.cos(am) * r) - 1, 1, 1, '#dc2626');
      break;
    }
    case 'window':
      R(px + 1, py + 1, 14, 12, '#f8fafc');
      R(px + 2, py + 2, 12, 10, '#9fd3ee');
      R(px + 2, py + 2, 12, 3, '#bfe3f5');
      R(px + 7, py + 2, 1, 10, '#f8fafc');
      R(px + 2, py + 7, 12, 1, '#f8fafc');
      R(px + 3, py + 3, 3, 1, '#fff');
      break;
    case 'ac':
      R(px + 1, py + 2, 14, 6, '#f8fafc');
      R(px + 1, py + 7, 14, 1, '#cbd5e1');
      R(px + 2, py + 8, 12, 1, '#e2e8f0');
      R(px + 12, py + 3, 1, 1, '#22c55e');
      break;
    case 'mirror':
      R(px + 3, py + 1, 10, 10, '#cbd5e1');
      R(px + 4, py + 2, 8, 8, '#dbeafe');
      R(px + 5, py + 3, 2, 3, '#fff');
      break;
    case 'poster':
      R(px + 3, py + 1, w - 6, 12, K);
      R(px + 5, py + 3, 6, 6, Y);
      R(px + 6, py + 4, 4, 4, K);
      R(px + 13, py + 3, w - 19, 1, Y);
      R(px + 13, py + 6, w - 21, 1, '#e5e7eb');
      R(px + 13, py + 8, w - 23, 1, '#e5e7eb');
      break;
    case 'cork':
      R(px + 2, py + 1, w - 4, 12, '#8b5e34');
      R(px + 3, py + 2, w - 6, 10, '#c08a52');
      R(px + 5, py + 3, 7, 6, '#fff');
      R(px + 14, py + 4, 6, 7, '#fde047');
      R(px + 22, py + 3, 6, 5, '#bfdbfe');
      R(px + 7, py + 3, 1, 1, '#ef4444');
      R(px + 16, py + 4, 1, 1, '#2563eb');
      break;
    case 'logo':
      R(px + 2, py + 1, w - 4, 12, K);
      R(px + 6, py + 3, 8, 1, Y);
      R(px + 5, py + 4, 1, 6, Y);
      R(px + 14, py + 4, 1, 6, Y);
      R(px + 6, py + 10, 8, 1, Y);
      R(px + 17, py + 5, w - 22, 2, Y);
      R(px + 17, py + 8, w - 26, 1, '#a8a29e');
      break;
  }
}

function prop(kind: string, px: number, py: number, t: number) {
  const x = px + 21;
  const y = py + 2;
  switch (kind) {
    case 'chart':
      R(x + 1, y + 2, 8, 7, '#fff');
      R(x + 2, y + 6, 1, 2, '#3b82f6');
      R(x + 4, y + 4, 1, 4, '#f59e0b');
      R(x + 6, y + 5, 1, 3, '#10b981');
      R(x + 2, y + 8, 6, 1, '#94a3b8');
      break;
    case 'pie':
      R(x + 2, y + 3, 6, 6, Y);
      R(x + 5, y + 3, 3, 3, '#3b82f6');
      R(x + 2, y + 3, 1, 1, '#f4efe6');
      R(x + 7, y + 8, 1, 1, '#f4efe6');
      break;
    case 'mega':
      R(x + 1, y + 5, 3, 3, '#be123c');
      R(x + 4, y + 3, 4, 7, '#fb7185');
      R(x + 8, y + 2, 1, 9, '#e11d48');
      break;
    case 'calendar':
      R(x + 1, y + 2, 8, 8, '#fff');
      R(x + 1, y + 2, 8, 2, '#ef4444');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) R(x + 2 + i * 2, y + 5 + j * 2, 1, 1, '#64748b');
      R(x + 6, y + 7, 1, 1, '#ef4444');
      break;
    case 'cap':
      R(x + 1, y + 4, 8, 2, '#111827');
      R(x + 3, y + 6, 4, 3, '#111827');
      R(x + 8, y + 5, 1, 4, Y);
      R(x + 3, y + 9, 5, 1, '#fff');
      break;
    case 'receipt':
      R(x + 1, y + 1, 6, 8, '#fff');
      R(x + 2, y + 3, 4, 1, '#cbd5e1');
      R(x + 2, y + 5, 4, 1, '#cbd5e1');
      R(x + 2, y + 7, 3, 1, '#cbd5e1');
      R(x + 3, y + 0, 6, 8, '#f8fafc');
      R(x + 4, y + 2, 4, 1, '#94a3b8');
      R(x + 4, y + 4, 3, 1, '#94a3b8');
      R(x - 1, y + 9, 10, 2, Y);
      R(x - 1, y + 9, 10, 1, '#fde68a');
      break;
    case 'trophy':
      R(x + 2, y + 1, 5, 4, Y);
      R(x + 1, y + 2, 1, 2, YD);
      R(x + 7, y + 2, 1, 2, YD);
      R(x + 4, y + 5, 1, 2, YD);
      R(x + 2, y + 7, 5, 2, '#7c4a1e');
      break;
    case 'gift':
      R(x + 1, y + 3, 7, 6, '#8b5cf6');
      R(x + 4, y + 3, 1, 6, '#fde047');
      R(x + 1, y + 5, 7, 1, '#fde047');
      R(x + 3, y + 1, 1, 2, '#fde047');
      R(x + 5, y + 1, 1, 2, '#fde047');
      break;
    case 'balloon': {
      const b = Math.round(Math.sin(t * 2));
      R(x + 4, y - 9 + b, 4, 5, '#ef4444');
      R(x + 5, y - 8 + b, 1, 1, '#fca5a5');
      R(x + 6, y - 4 + b, 1, 10, '#9ca3af');
      R(x + 0, y - 7 - b, 4, 5, '#3b82f6');
      R(x + 1, y - 6 - b, 1, 1, '#93c5fd');
      R(x + 2, y - 2 - b, 1, 8, '#9ca3af');
      R(x + 1, y + 6, 7, 3, '#e5e7eb');
      break;
    }
    case 'camera':
      R(x + 1, y + 4, 8, 5, '#1f2937');
      R(x + 3, y + 5, 3, 3, '#60a5fa');
      R(x + 4, y + 6, 1, 1, '#fff');
      R(x + 2, y + 3, 2, 1, '#1f2937');
      R(x + 7, y + 5, 1, 1, '#ef4444');
      break;
    case 'labels':
      R(x + 1, y + 1, 7, 9, '#fff');
      for (let j = 0; j < 4; j++) {
        R(x + 2, y + 2 + j * 2, 2, 1, Y);
        R(x + 5, y + 2 + j * 2, 2, 1, Y);
      }
      break;
    case 'helmet':
      R(x + 1, y + 3, 7, 6, '#111827');
      R(x + 2, y + 2, 5, 1, '#111827');
      R(x + 2, y + 5, 5, 2, '#94a3b8');
      R(x + 2, y + 5, 2, 1, '#e2e8f0');
      break;
    case 'headphones':
      R(x + 1, y + 3, 1, 4, '#111827');
      R(x + 7, y + 3, 1, 4, '#111827');
      R(x + 2, y + 2, 5, 1, '#111827');
      R(x + 0, y + 6, 2, 3, '#ef4444');
      R(x + 7, y + 6, 2, 3, '#ef4444');
      break;
    case 'cake':
      R(x + 1, y + 6, 7, 4, '#f9a8d4');
      R(x + 1, y + 5, 7, 1, '#fff');
      R(x + 1, y + 7, 7, 1, '#fbcfe8');
      R(x + 4, y + 2, 1, 3, '#60a5fa');
      R(x + 4, y + 1, 1, 1, Math.floor(t * 6) % 2 ? '#f59e0b' : '#fde047');
      break;
    case 'sio':
      R(x + 2, y + 2, 5, 1, Y);
      R(x + 1, y + 3, 1, 5, Y);
      R(x + 7, y + 3, 1, 5, Y);
      R(x + 2, y + 8, 5, 1, Y);
      R(x + 3, y + 4, 1, 1, K);
      R(x + 5, y + 4, 1, 1, K);
      R(x + 3, y + 6, 3, 1, '#f4a3b4');
      break;
    case 'map':
      R(x + 1, y + 2, 8, 7, '#fef3c7');
      R(x + 3, y + 2, 1, 7, '#d6b98c');
      R(x + 6, y + 2, 1, 7, '#d6b98c');
      R(x + 4, y + 4, 2, 2, '#ef4444');
      R(x + 4, y + 6, 1, 1, '#b91c1c');
      break;
    case 'keys':
      R(x + 1, y + 3, 4, 4, Y);
      R(x + 2, y + 4, 2, 2, '#f4efe6');
      R(x + 5, y + 5, 4, 1, YD);
      R(x + 7, y + 6, 1, 2, YD);
      R(x + 8, y + 6, 1, 1, YD);
      break;
    case 'mail':
      R(x + 1, y + 3, 8, 6, '#fff');
      R(x + 1, y + 3, 8, 1, '#cbd5e1');
      R(x + 2, y + 4, 1, 1, '#94a3b8');
      R(x + 3, y + 5, 1, 1, '#94a3b8');
      R(x + 4, y + 6, 2, 1, '#94a3b8');
      R(x + 6, y + 5, 1, 1, '#94a3b8');
      R(x + 7, y + 4, 1, 1, '#94a3b8');
      R(x + 6, y + 7, 2, 1, Y);
      break;
    case 'flyer':
      R(x + 2, y + 1, 6, 9, Y);
      R(x + 3, y + 2, 4, 3, '#fff');
      R(x + 3, y + 6, 4, 1, K);
      R(x + 3, y + 8, 3, 1, K);
      R(x + 1, y + 2, 1, 7, YD);
      break;
    case 'banner':
      R(x + 1, y + 1, 7, 7, Y);
      R(x + 2, y + 2, 5, 2, K);
      R(x + 2, y + 5, 4, 1, '#fff');
      R(x + 4, y + 8, 1, 2, '#475569');
      R(x + 2, y + 10, 5, 1, '#475569');
      break;
    case 'calc':
      R(x + 2, y + 2, 6, 8, '#64748b');
      R(x + 3, y + 3, 4, 2, '#a7f3d0');
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) R(x + 3 + i * 2, y + 6 + j * 2, 1, 1, '#e2e8f0');
      break;
  }
}

function drawObj(o: OfficeObj, t: number, office: Office) {
  const px = o.x * T;
  const py = o.y * T;
  switch (o.type) {
    case 'desk': {
      const d = MENU_BY_ID[o.menu!];
      R(px + 1, py + 13, 46, 2, 'rgba(0,0,0,.12)');
      R(px + 1, py + 1, 46, 11, d.reserved ? '#ece7de' : '#f4efe6');
      R(px + 1, py + 1, 46, 1, '#fffaf1');
      R(px + 1, py + 11, 46, 2, '#d4c9b5');
      R(px + 2, py + 13, 2, 2, '#7c8490');
      R(px + 44, py + 13, 2, 2, '#7c8490');
      [0, 1].forEach((si) => {
        const mx = px + si * 32;
        if (d.reserved) {
          R(mx + 3, py + 3, 10, 7, '#fff');
          R(mx + 4, py + 5, 8, 1, '#e2e8f0');
          R(mx + 4, py + 7, 6, 1, '#e2e8f0');
          return;
        }
        const on = office.seatActive(o.idx!, si);
        if (on) {
          C.fillStyle = 'rgba(150,215,255,.35)';
          C.fillRect(mx + 1, py - 6, 14, 14);
        }
        R(mx + 3, py - 4, 10, 8, '#2f3440');
        R(mx + 3, py - 4, 10, 1, '#4a5161');
        R(mx + 7, py + 4, 2, 3, '#2f3440');
        R(mx + 5, py + 7, 6, 1, '#2f3440');
        R(mx + 11, py + 2, 1, 1, on ? '#3ee07a' : '#6b7280');
      });
      prop(d.prop, px - 2, py, t);
      if (office.seatActive(o.idx!, 2)) {
        R(px + 2, py + 3, 7, 6, '#475569');
        R(px + 3, py + 4, 5, 4, '#93c5fd');
        R(px + 1, py + 9, 9, 2, '#94a3b8');
      }
      if (office.seatActive(o.idx!, 3)) {
        R(px + 39, py + 3, 7, 6, '#475569');
        R(px + 40, py + 4, 5, 4, '#93c5fd');
        R(px + 38, py + 9, 9, 2, '#94a3b8');
      }
      break;
    }
    case 'sidechair': {
      if (!office.seatOcc.has(`${o.idx}:${o.si}`)) break;
      const cx = px + 8;
      if (o.si === 2) {
        R(cx - 6, py + 3, 4, 10, '#2b2f38');
        R(cx - 3, py + 6, 8, 7, '#3c4250');
        R(cx - 3, py + 6, 8, 1, '#4f5666');
      } else {
        R(cx + 2, py + 3, 4, 10, '#2b2f38');
        R(cx - 5, py + 6, 8, 7, '#3c4250');
        R(cx - 5, py + 6, 8, 1, '#4f5666');
      }
      break;
    }
    case 'chair': {
      const cx = px + 8;
      R(cx - 5, py + 1, 10, 6, '#2b2f38');
      R(cx - 5, py + 1, 10, 1, '#454b59');
      R(cx - 6, py + 7, 12, 6, '#3c4250');
      R(cx - 6, py + 7, 12, 1, '#4f5666');
      break;
    }
    case 'plant':
      R(px + 3, py + 14, 10, 2, 'rgba(0,0,0,.15)');
      R(px + 4, py + 9, 8, 6, '#b45309');
      R(px + 3, py + 8, 10, 2, '#c2410c');
      R(px + 2, py + 1, 12, 8, '#15803d');
      R(px + 4, py - 3, 8, 5, '#16a34a');
      R(px + 1, py + 3, 3, 4, '#166534');
      R(px + 12, py + 2, 3, 4, '#166534');
      R(px + 5, py - 2, 2, 2, '#4ade80');
      R(px + 9, py + 2, 2, 2, '#4ade80');
      R(px + 4, py + 5, 2, 1, '#4ade80');
      break;
    case 'shelf':
      R(px + 1, py - 10, 14, 25, '#7c4a1e');
      R(px + 2, py - 9, 12, 23, '#a16207');
      for (let j = 0; j < 3; j++) {
        const yy = py - 8 + j * 8;
        R(px + 2, yy + 6, 12, 1, '#7c4a1e');
        const cols = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7'];
        for (let i = 0; i < 5; i++) R(px + 3 + i * 2, yy + (i % 2), 2, 6 - (i % 2), cols[(i + j) % 5]);
      }
      break;
    case 'cabinet':
      R(px + 1, py - 8, 14, 22, '#94a3b8');
      R(px + 1, py - 8, 14, 1, '#cbd5e1');
      for (let j = 0; j < 3; j++) {
        R(px + 1, py - 2 + j * 6, 14, 1, '#64748b');
        R(px + 6, py - 5 + j * 6, 4, 1, '#e2e8f0');
      }
      break;
    case 'printer':
      R(px + 1, py + 4, 14, 10, '#e5e7eb');
      R(px + 1, py + 4, 14, 1, '#f8fafc');
      R(px + 1, py + 2, 14, 3, '#9ca3af');
      R(px + 4, py + 0, 8, 3, '#fff');
      R(px + 3, py + 11, 10, 2, '#cbd5e1');
      R(px + 12, py + 6, 1, 1, '#22c55e');
      break;
    case 'boxes':
      R(px + 1, py + 6, 11, 8, '#c2855a');
      R(px + 1, py + 6, 11, 1, '#d9a57a');
      R(px + 5, py + 6, 3, 8, '#e7c9a6');
      R(px + 6, py + 1, 8, 6, '#b07548');
      R(px + 9, py + 1, 2, 6, '#e7c9a6');
      break;
    case 'locker':
      R(px, py - 9, o.w * T, 23, '#475569');
      R(px, py - 9, o.w * T, 1, '#64748b');
      for (let i = 0; i < o.w * 2; i++) {
        R(px + 1 + i * 8, py - 8, 7, 21, '#56677e');
        R(px + 6 + i * 8, py + 1, 1, 2, '#cbd5e1');
        R(px + 2 + i * 8, py - 6, 4, 1, '#3f4f63');
        R(px + 2 + i * 8, py - 4, 4, 1, '#3f4f63');
      }
      break;
    case 'counter': {
      const w = o.w * T;
      R(px, py + 1, w, 8, '#d6d3d1');
      R(px, py + 1, w, 1, '#e7e5e4');
      R(px, py + 9, w, 6, '#78716c');
      for (let i = 0; i < o.w; i++) {
        R(px + i * 16, py + 9, 1, 6, '#57534e');
        R(px + i * 16 + 7, py + 11, 2, 1, '#d6d3d1');
      }
      (o.items || []).forEach((it, i) => {
        const ix = px + i * 16;
        if (it === 'coffee') {
          R(ix + 3, py - 5, 10, 12, '#1f2937');
          R(ix + 4, py - 4, 8, 3, '#374151');
          R(ix + 6, py + 3, 4, 3, '#fff');
          R(ix + 11, py - 3, 1, 1, Math.floor(t * 2) % 2 ? '#ef4444' : '#7f1d1d');
          if (Math.floor(t * 2) % 3 === 0) R(ix + 7, py - 1, 1, 2, 'rgba(255,255,255,.7)');
        }
        if (it === 'kettle') {
          R(ix + 5, py - 1, 7, 7, '#e5e7eb');
          R(ix + 6, py - 2, 5, 1, '#9ca3af');
          R(ix + 12, py + 1, 1, 3, '#9ca3af');
        }
        if (it === 'sink') {
          R(ix + 2, py + 2, 12, 6, '#cbd5e1');
          R(ix + 3, py + 3, 10, 4, '#94a3b8');
          R(ix + 7, py - 1, 2, 4, '#9ca3af');
        }
        if (it === 'micro') {
          R(ix + 1, py - 4, 14, 10, '#e5e7eb');
          R(ix + 2, py - 3, 8, 8, '#1f2937');
          R(ix + 12, py - 2, 2, 1, '#22c55e');
        }
      });
      break;
    }
    case 'fridge':
      R(px + 1, py - 10, 14, 24, '#e5e7eb');
      R(px + 1, py - 10, 14, 1, '#f8fafc');
      R(px + 1, py - 2, 14, 1, '#cbd5e1');
      R(px + 12, py - 8, 1, 4, '#94a3b8');
      R(px + 12, py + 1, 1, 6, '#94a3b8');
      R(px + 3, py - 7, 3, 3, '#fde047');
      R(px + 6, py - 6, 2, 2, '#f472b6');
      break;
    case 'dispenser':
      R(px + 4, py - 7, 8, 8, '#7dd3fc');
      R(px + 5, py - 6, 2, 6, '#bae6fd');
      R(px + 3, py + 1, 10, 13, '#f1f5f9');
      R(px + 3, py + 1, 10, 1, '#fff');
      R(px + 5, py + 5, 2, 2, '#ef4444');
      R(px + 9, py + 5, 2, 2, '#3b82f6');
      R(px + 4, py + 9, 8, 1, '#cbd5e1');
      break;
    case 'bar':
      R(px + 1, py + 3, o.w * T - 2, 8, '#a16207');
      R(px + 1, py + 3, o.w * T - 2, 1, '#ca8a04');
      R(px + 1, py + 11, o.w * T - 2, 2, '#713f12');
      R(px + 10, py + 4, 3, 3, '#fff');
      R(px + 26, py + 5, 3, 3, '#fff');
      R(px + 40, py + 4, 4, 3, '#fde68a');
      break;
    case 'round':
      R(px + 2, py + 4, 12, 9, '#e7e5e4');
      R(px + 3, py + 3, 10, 1, '#f5f5f4');
      R(px + 7, py + 13, 2, 2, '#78716c');
      R(px + 6, py + 3, 3, 3, '#16a34a');
      R(px + 6, py + 6, 3, 2, '#f8fafc');
      break;
    case 'sofa': {
      const w = o.w * T;
      const c = o.color!;
      const dk = shade(c, -0.25);
      const lt = shade(c, 0.2);
      if (o.face === 'down') {
        R(px, py + 1, w, 6, dk);
        R(px, py + 6, w, 8, c);
        for (let i = 1; i < o.w; i++) R(px + i * 16, py + 7, 1, 6, dk);
        R(px, py + 1, 3, 13, dk);
        R(px + w - 3, py + 1, 3, 13, dk);
        R(px + 3, py + 6, w - 6, 1, lt);
      } else {
        R(px, py + 2, w, 8, c);
        R(px, py + 2, w, 1, lt);
        for (let i = 1; i < o.w; i++) R(px + i * 16, py + 3, 1, 6, dk);
        R(px, py + 9, w, 6, dk);
        R(px, py + 2, 3, 13, dk);
        R(px + w - 3, py + 2, 3, 13, dk);
      }
      break;
    }
    case 'beanbag': {
      const c = o.color!;
      R(px + 1, py + 5, 14, 9, shade(c, -0.2));
      R(px + 2, py + 4, 12, 8, c);
      R(px + 4, py + 3, 8, 3, shade(c, 0.2));
      R(px + 1, py + 13, 14, 2, 'rgba(0,0,0,.15)');
      break;
    }
    case 'tvstand': {
      const w = o.w * T;
      R(px + 2, py + 8, w - 4, 6, '#57534e');
      R(px + 2, py + 8, w - 4, 1, '#78716c');
      R(px + 4, py - 10, w - 8, 17, '#0f172a');
      R(px + 5, py - 9, w - 10, 15, '#172554');
      R(px + 7, py - 7, w - 14, 2, Y);
      const s = (t * 12) % (w - 18);
      R(px + 7, py - 3, w - 14, 1, '#334155');
      R(px + 7 + s, py - 3, 4, 1, '#fde047');
      R(px + 7, py - 0, (w - 14) * 0.6, 1, '#93c5fd');
      R(px + 7, py + 2, (w - 14) * 0.35, 1, '#93c5fd');
      R(px + w / 2 - 1, py + 6, 2, 2, '#0f172a');
      break;
    }
    case 'wudhu': {
      const w = o.w * T;
      R(px, py + 1, w, 7, '#cbd5e1');
      R(px, py + 1, w, 1, '#e2e8f0');
      R(px, py + 12, w, 2, '#94a3b8');
      for (let i = 0; i < o.w; i++) {
        R(px + i * 16 + 7, py - 3, 2, 6, '#9ca3af');
        R(px + i * 16 + 6, py + 3, 4, 1, '#64748b');
        R(px + i * 16 + 4, py + 9, 8, 1, '#bae6fd');
      }
      break;
    }
    case 'toilet':
      R(px + 4, py + 1, 8, 4, '#f1f5f9');
      R(px + 3, py + 5, 10, 8, '#fff');
      R(px + 5, py + 7, 6, 4, '#e2e8f0');
      break;
    case 'wastafel':
      R(px + 2, py + 2, 12, 8, '#e5e7eb');
      R(px + 4, py + 4, 8, 4, '#bae6fd');
      R(px + 7, py + 1, 2, 3, '#9ca3af');
      R(px + 6, py + 10, 4, 4, '#cbd5e1');
      break;
  }
}

function drawPerson(p: Person, t: number) {
  const L = p.look;
  const x = Math.round(p.px);
  const b = Math.round(p.pb);
  const walking = p.mode === 'walk';
  const f = walking ? Math.floor(t * 8 + p.seed) % 2 : 0;
  const dir = p.dir || 'down';
  const s = dir === 'left' ? -1 : 1;
  const RX = (dx: number, y: number, w: number, h: number, c: string) => (s > 0 ? R(x + dx, y, w, h, c) : R(x - dx - w, y, w, h, c));
  const shirtD = shade(L.shirt, -0.18);
  const head = (top: number, view: 'front' | 'back' | 'side') => {
    if (L.hijab) {
      const hd = shade(L.hijab, -0.15);
      if (view === 'front') {
        RX(-4, top - 1, 8, 9, L.hijab);
        RX(-2, top + 1, 4, 5, L.skin);
        RX(-2, top + 3, 1, 1, '#2b2b2b');
        RX(1, top + 3, 1, 1, '#2b2b2b');
        RX(-5, top + 7, 10, 3, L.hijab);
        RX(-4, top - 1, 8, 1, hd);
      } else if (view === 'back') {
        RX(-4, top - 1, 8, 9, L.hijab);
        RX(-5, top + 7, 10, 3, hd);
        RX(-1, top, 2, 7, hd);
      } else {
        RX(-4, top - 1, 8, 9, L.hijab);
        RX(0, top + 1, 3, 5, L.skin);
        RX(1, top + 3, 1, 1, '#2b2b2b');
        RX(-5, top + 7, 9, 3, L.hijab);
      }
      return;
    }
    const long = L.style === 'panjang';
    if (view === 'front') {
      RX(-3, top, 6, 6, L.skin);
      RX(-2, top + 3, 1, 1, '#2b2b2b');
      RX(1, top + 3, 1, 1, '#2b2b2b');
      RX(-3, top + 4, 1, 1, '#eaa190');
      RX(2, top + 4, 1, 1, '#eaa190');
      if (long) {
        RX(-4, top - 1, 8, 2, L.hair);
        RX(-4, top + 1, 1, 7, L.hair);
        RX(3, top + 1, 1, 7, L.hair);
      } else {
        RX(-3, top - 1, 6, 2, L.hair);
        RX(-3, top + 1, 1, 1, L.hair);
        RX(2, top + 1, 1, 1, L.hair);
      }
    } else if (view === 'back') {
      if (long) RX(-4, top - 1, 8, 10, L.hair);
      else {
        RX(-3, top - 1, 6, 7, L.hair);
        RX(-3, top + 5, 6, 1, L.skin);
      }
    } else {
      RX(-3, top, 6, 6, L.skin);
      RX(1, top + 3, 1, 1, '#2b2b2b');
      RX(-3, top - 1, 6, 2, L.hair);
      RX(-3, top + 1, 3, 3, L.hair);
      if (long) RX(-4, top + 1, 2, 7, L.hair);
    }
  };
  if (p.mode === 'sitSide') {
    RX(-3, b - 9, 6, 7, L.shirt);
    RX(-1, b - 8, 2, 4, shirtD);
    RX(1, b - 4, 2, 1, L.skin);
    RX(-2, b - 2, 5, 2, L.pants);
    RX(3, b - 2, 1, 2, '#2b2b2b');
    head(b - 15, 'side');
    return;
  }
  if (p.mode === 'sit') {
    const bob = Math.floor(t * 3 + p.seed * 7) % 5 === 0 ? 1 : 0;
    RX(-5, b - 8, 10, 8, shirtD);
    RX(-4, b - 8, 8, 7, L.shirt);
    head(b - 14 + bob, 'front');
    return;
  }
  if (p.mode === 'lounge') {
    RX(-4, b - 10, 8, 6, L.shirt);
    RX(-3, b - 4, 6, 3, L.pants);
    RX(-3, b - 2, 2, 1, '#2b2b2b');
    RX(1, b - 2, 2, 1, '#2b2b2b');
    RX(-1, b - 8, 3, 3, '#111827');
    RX(0, b - 7, 1, 1, '#60a5fa');
    head(b - 16, 'front');
    return;
  }
  if (p.mode === 'loungeBack') {
    RX(-4, b - 10, 8, 8, L.shirt);
    RX(-5, b - 9, 1, 5, L.shirt);
    RX(4, b - 9, 1, 5, L.shirt);
    head(b - 16, 'back');
    return;
  }
  R(x - 4, b - 1, 8, 2, 'rgba(0,0,0,.18)');
  if (dir === 'down' || dir === 'up') {
    const l1 = f ? 4 : 5;
    const l2 = f ? 5 : 4;
    RX(-3, b - 6, 3, l1, L.pants);
    RX(0, b - 6, 3, l2, L.pants);
    RX(-3, b - 6 + l1 - 1, 3, 1, '#2b2b2b');
    RX(0, b - 6 + l2 - 1, 3, 1, '#2b2b2b');
    RX(-4, b - 12, 8, 7, L.shirt);
    RX(-4, b - 6, 8, 1, shirtD);
    const sw = walking ? (f ? 1 : -1) : 0;
    RX(-5, b - 12 + sw, 1, 5, shirtD);
    RX(4, b - 12 - sw, 1, 5, shirtD);
    RX(-5, b - 7 + sw, 1, 1, L.skin);
    RX(4, b - 7 - sw, 1, 1, L.skin);
    if (p.cup && dir === 'down') {
      RX(4, b - 9, 2, 3, '#fff');
      RX(4, b - 9, 2, 1, '#7c4a1e');
    }
    head(b - 18, dir === 'down' ? 'front' : 'back');
  } else {
    if (f) {
      RX(-3, b - 6, 2, 5, L.pants);
      RX(1, b - 6, 2, 5, L.pants);
      RX(-3, b - 1, 2, 1, '#2b2b2b');
      RX(1, b - 1, 3, 1, '#2b2b2b');
    } else {
      RX(-2, b - 6, 3, 5, L.pants);
      RX(-2, b - 1, 4, 1, '#2b2b2b');
    }
    RX(-3, b - 12, 6, 7, L.shirt);
    RX(-3, b - 6, 6, 1, shirtD);
    const sw = walking ? (f ? 1 : -1) : 0;
    RX(-1 + sw, b - 11, 2, 5, shirtD);
    RX(-1 + sw, b - 7, 2, 1, L.skin);
    if (p.cup) {
      RX(2, b - 9, 2, 3, '#fff');
      RX(2, b - 9, 2, 1, '#7c4a1e');
    }
    head(b - 18, 'side');
  }
}

/** Titik atas label nama avatar (piksel denah). */
export function tagTop(p: Person): number {
  if (p.mode === 'sitSide') return p.pb - 18;
  if (p.mode === 'sit') return p.pb - 16;
  if (p.mode === 'lounge' || p.mode === 'loungeBack') return p.pb - 18;
  return p.pb - 21;
}

/** Gambar satu bingkai: latar, benda dinding, lalu benda & avatar diurutkan dari atas ke bawah. */
export function drawFrame(ctx: Ctx, office: Office, bgLayer: HTMLCanvasElement, nowMs: number): void {
  C = ctx;
  const t = nowMs / 1000;
  const m = office.m;
  ctx.drawImage(bgLayer, 0, 0);
  for (const o of m.mounts) drawMount(o, nowMs);
  const list: { key: number; fn: () => void }[] = [];
  for (const o of m.objs) {
    let key = (o.y + o.h) * T;
    if (o.type === 'chair') key = (o.y + 1) * T - 8;
    if (o.type === 'beanbag' || o.type === 'sofa') key = (o.y + 1) * T - 3;
    list.push({ key, fn: () => drawObj(o, t, office) });
  }
  for (const p of office.people.values()) {
    if (p.mode === 'off' || p.mode === 'hidden') continue;
    let key = p.pb;
    if (p.mode === 'sit') key = p.pb - 1.1;
    if (p.mode === 'sitSide') key = p.pb + 5;
    if (p.mode === 'lounge' || p.mode === 'loungeBack') key = (p.ty + 1) * T;
    list.push({ key, fn: () => drawPerson(p, t) });
  }
  list.sort((a, b) => a.key - b.key).forEach((i) => i.fn());
}
