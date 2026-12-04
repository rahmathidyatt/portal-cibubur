/**
 * Tata letak 12 flyer agen. Koordinat (piksel desain 1414 × 2000) diukur dari contoh flyer yang sudah terisi:
 * "box" = batas tinta teks contoh, "sample" = teks contoh. Ukuran huruf dihitung ulang dari keduanya saat render,
 * jadi teks baru berada di posisi & ukuran yang sama, lalu mengecil bila lebih panjang dari maxW.
 */
import { shownPhone } from '../surat/suratLayout';

export const FLYER_W = 1414;
export const FLYER_H = 2000;

export interface FlyerData {
  nama: string;
  kode: string;
  telepon: string;
  teleponTampil: string;
  unit: string; // mis. "Universe"
  area: string; // mis. "Cibubur, Bogor"
  alamat: string;
  teleponKantor: string;
}

export type TextKey = 'name' | 'nameKode' | 'phone' | 'unit' | 'unitFull' | 'area' | 'officePhone' | 'nameKodePhone';

export interface TextSlot {
  key: TextKey;
  sample: string;
  box: [number, number, number, number];
  align: 'left' | 'center' | 'right';
  maxW: number;
  color?: string;
  /** Tebal huruf Montserrat seperti contoh (bawaan 700 Bold). */
  weight?: number;
}

/** Blok alamat rata kanan: unit di atas, alamat bisa beberapa baris, telepon kantor di bawah. */
export interface AddressBlock {
  unit: TextSlot;
  lines: [TextSlot, TextSlot]; // contoh 2 baris (jarak antarbaris diambil dari sini)
  phone?: TextSlot;
  maxLines: number;
}

export interface FlyerLayout {
  id: number;
  title: string;
  texts: TextSlot[];
  address?: AddressBlock;
  /** Alamat satu baris (Design 10, di dalam bar hitam). */
  addressLine?: TextSlot;
  photo?: { cx: number; cy: number; r: number };
  qr?: { x0: number; y0: number; x1: number; y1: number; radius: number };
}

const B = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [x0, y0, x1, y1];
const unitLogo = (box: [number, number, number, number]): TextSlot => ({ key: 'unit', sample: 'Universe', box, align: 'center', maxW: 420 });
const PHONE = '081 1300 9817';
const NK = 'BRIGITA (BRIG)';

/** Kartu kontak Fast Loan (Design 2) & Design 12 (sama, digeser ke bawah dy). */
const cardTexts = (dy: number): TextSlot[] => [
  { key: 'nameKode', sample: NK, box: B(453, 1570 + dy, 902, 1625 + dy), align: 'left', maxW: 585, weight: 600 },
  { key: 'unitFull', sample: 'Brighton Universe', box: B(452, 1631 + dy, 822, 1671 + dy), align: 'left', maxW: 585 },
  { key: 'area', sample: 'BSD, Tangerang Selatan', box: B(451, 1687 + dy, 848, 1718 + dy), align: 'left', maxW: 585, weight: 500 },
  { key: 'phone', sample: PHONE, box: B(499, 1739 + dy, 816, 1773 + dy), align: 'left', maxW: 540 }
];

/** Kartu kontak bawah (Design 5, 8, 9). */
const ribbonTexts = (phoneBox: [number, number, number, number]): TextSlot[] => [
  { key: 'nameKode', sample: NK, box: B(380, 1778, 741, 1823), align: 'left', maxW: 440 },
  { key: 'unitFull', sample: 'Brighton Universe', box: B(378, 1837, 647, 1866), align: 'left', maxW: 440 },
  { key: 'area', sample: 'Cibubur, Bogor', box: B(377, 1873, 576, 1898), align: 'left', maxW: 440, weight: 500 },
  { key: 'phone', sample: PHONE, box: phoneBox, align: 'left', maxW: 1395 - phoneBox[0] }
];

/** y = batas atas tinta: unit, alamat baris 1, alamat baris 2, telepon kantor. */
const addressBlock = (y: [number, number, number, number]): AddressBlock => ({
  unit: { key: 'unitFull', sample: 'Brighton Universe', box: B(979, y[0], 1309, y[0] + 35), align: 'right', maxW: 560 },
  lines: [
    { key: 'unit', sample: 'Jl. Menuju Mimpi Jadi Nyata,', box: B(985, y[1], 1309, y[1] + 25), align: 'right', maxW: 420, weight: 500 },
    { key: 'unit', sample: '#HanyaDiBrighton No.1', box: B(997, y[2], 1302, y[2] + 25), align: 'right', maxW: 420, weight: 500 }
  ],
  phone: { key: 'officePhone', sample: '021 9999 0000', box: B(1049, y[3], 1309, y[3] + 24), align: 'right', maxW: 560 },
  maxLines: 3
});

export const FLYERS: FlyerLayout[] = [
  {
    id: 1,
    title: 'Jual Beli Sewa 1',
    texts: [
      { key: 'unit', sample: 'Universe', box: B(904, 218, 1207, 273), align: 'center', maxW: 560 },
      { key: 'name', sample: 'BRIGITA', box: B(93, 1640, 297, 1675), align: 'left', maxW: 440 },
      { key: 'phone', sample: PHONE, box: B(147, 1702, 482, 1737), align: 'left', maxW: 390 }
    ],
    qr: { x0: 1087, y0: 1502, x1: 1353, y1: 1757, radius: 24 }
  },
  {
    id: 2,
    title: 'Fast Loan',
    texts: cardTexts(0),
    photo: { cx: 243.5, cy: 1672.5, r: 173 },
    qr: { x0: 1076, y0: 1581, x1: 1327, y1: 1827, radius: 24 }
  },
  {
    id: 3,
    title: 'Jual Beli Sewa 3',
    texts: [unitLogo(B(1016, 169, 1228, 205)), { key: 'nameKodePhone', sample: `${NK} ${PHONE}`, box: B(336, 1758, 1080, 1804), align: 'center', maxW: 790 }],
    qr: { x0: 93, y0: 1378, x1: 327, y1: 1607, radius: 20 }
  },
  {
    id: 4,
    title: 'Jual Beli Sewa 4',
    texts: [
      unitLogo(B(1012, 174, 1229, 211)),
      { key: 'phone', sample: PHONE, box: B(827, 1851, 1236, 1896), align: 'left', maxW: 470 },
      { key: 'nameKode', sample: NK, box: B(91, 1877, 543, 1931), align: 'left', maxW: 590 }
    ],
    qr: { x0: 87, y0: 1423, x1: 333, y1: 1664, radius: 20 }
  },
  {
    id: 5,
    title: 'Womanpreneur',
    texts: [unitLogo(B(1079, 162, 1253, 193)), ...ribbonTexts(B(862, 1840, 1303, 1886))],
    photo: { cx: 202, cy: 1824.5, r: 151.5 }
  },
  {
    id: 6,
    title: 'BrightonAja',
    texts: [
      unitLogo(B(1051, 146, 1225, 177)),
      { key: 'name', sample: 'BRIGITA', box: B(107, 1801, 303, 1834), align: 'left', maxW: 560 },
      { key: 'phone', sample: PHONE, box: B(105, 1858, 505, 1901), align: 'left', maxW: 560 }
    ],
    address: addressBlock([1768, 1809, 1846, 1887])
  },
  {
    id: 7,
    title: 'Milenial 1',
    texts: [
      unitLogo(B(1036, 149, 1235, 182)),
      { key: 'nameKode', sample: NK, box: B(106, 1784, 482, 1830), align: 'left', maxW: 560 },
      { key: 'phone', sample: PHONE, box: B(103, 1842, 439, 1877), align: 'left', maxW: 560 }
    ],
    address: addressBlock([1781, 1822, 1858, 1893])
  },
  {
    id: 8,
    title: 'Milenial 2',
    texts: [unitLogo(B(1079, 163, 1253, 194)), ...ribbonTexts(B(869, 1840, 1309, 1886))],
    photo: { cx: 203, cy: 1825, r: 152 }
  },
  {
    id: 9,
    title: 'Milenial 3',
    texts: [unitLogo(B(1079, 163, 1253, 194)), ...ribbonTexts(B(862, 1840, 1303, 1886))],
    photo: { cx: 200.5, cy: 1825, r: 150.5 }
  },
  {
    id: 10,
    title: 'Rekrut 1',
    texts: [
      unitLogo(B(1008, 186, 1238, 227)),
      { key: 'nameKode', sample: NK, box: B(120, 1266, 536, 1317), align: 'left', maxW: 650 },
      { key: 'phone', sample: PHONE, box: B(115, 1327, 680, 1387), align: 'left', maxW: 650 },
      { key: 'unitFull', sample: 'Brighton Universe', box: B(118, 1548, 461, 1583), align: 'left', maxW: 1180, color: '#ffffff' }
    ],
    addressLine: { key: 'unit', sample: 'Jl. Menuju Mimpi Jadi Nyata', box: B(115, 1589, 523, 1615), align: 'left', maxW: 1180, color: '#ffffff', weight: 500 }
  },
  {
    id: 11,
    title: 'Rekrut 2',
    texts: [],
    qr: { x0: 980, y0: 1707, x1: 1198, y1: 1920, radius: 18 }
  },
  {
    id: 12,
    title: 'Jual Beli Sewa 2',
    texts: cardTexts(102),
    photo: { cx: 256.5, cy: 1775.5, r: 168.5 },
    qr: { x0: 1051, y0: 1647, x1: 1319, y1: 1904, radius: 24 }
  }
];

/** Teks untuk satu slot dari data agen ('' = tidak ditulis). */
export function textFor(key: TextKey, d: FlyerData): string {
  const nama = d.nama.trim().toUpperCase();
  const kode = d.kode.trim().toUpperCase();
  const nameKode = kode ? `${nama} (${kode})` : nama;
  const phone = d.telepon.replace(/\D/g, '').length >= 9 ? shownPhone(d) : '';
  const unit = d.unit.trim();
  switch (key) {
    case 'name':
      return nama;
    case 'nameKode':
      return nameKode;
    case 'phone':
      return phone;
    case 'unit':
      return unit;
    case 'unitFull':
      return unit ? `Brighton ${unit}` : '';
    case 'area':
      return d.area.trim();
    case 'officePhone':
      return d.teleponKantor.trim();
    case 'nameKodePhone':
      return [nameKode, phone].filter(Boolean).join(' ');
  }
}

export const flyerFileName = (id: number, nama: string, ext: 'png' | 'pdf') =>
  `flyer-design-${id}-${nama.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agen'}.${ext}`;
