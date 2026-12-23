import type { PortalRoute } from '../../hooks/useHashRoute';

/** Meja di denah Kantor. Satu meja = satu sub menu admin (menu bertingkat jadi satu meja). */
export interface DeskMenu {
  id: string;
  short: string;
  full: string;
  group: KantorGroup;
  prop: string;
  reserved?: boolean;
}

export type KantorGroup = 'Ringkasan' | 'Operasional' | 'Smart Messenger' | 'Konten portal' | 'Finance';

export const DESK_MENUS: DeskMenu[] = [
  { id: 'statistik', short: 'Statistik', full: 'Statistik portal', group: 'Ringkasan', prop: 'chart' },
  { id: 'kantor', short: 'Kantor', full: 'Kantor (denah ruang kerja)', group: 'Ringkasan', prop: 'map' },
  { id: 'kelola', short: 'Kelola staf', full: 'Kelola staf', group: 'Ringkasan', prop: 'keys' },
  { id: 'analisis', short: 'Analisis', full: 'Analisis: Rekap Closing, Rekap Medpro, Penggunaan Gemini', group: 'Ringkasan', prop: 'pie' },
  { id: 'bc', short: 'BC Terjadwal', full: 'BC Terjadwal', group: 'Operasional', prop: 'mega' },
  { id: 'floortime', short: 'Floor Time', full: 'Floor Time Scheduler', group: 'Operasional', prop: 'calendar' },
  { id: 'training', short: 'Training', full: 'Training Brighton: Rekap nilai & BC, Tracking Nilai', group: 'Operasional', prop: 'cap' },
  { id: 'medpro', short: 'Nota Medpro', full: 'Nota Medpro: Data nota, Input nota', group: 'Operasional', prop: 'receipt' },
  { id: 'closing', short: 'Closing', full: 'Closing: Data closing, Closing Reward', group: 'Operasional', prop: 'trophy' },
  { id: 'wof', short: 'WOF', full: 'WOF (closing di bulan ulang tahun)', group: 'Operasional', prop: 'gift' },
  { id: 'brightday', short: 'Bright Day', full: 'Bright Day: Daftar hadir, Report', group: 'Operasional', prop: 'balloon' },
  { id: 'fotopa', short: 'Foto PA', full: 'Foto PA', group: 'Operasional', prop: 'camera' },
  { id: 'stiker', short: 'Stiker Nama', full: 'Stiker Nama', group: 'Operasional', prop: 'labels' },
  { id: 'surat', short: 'Surat Layanan', full: 'Surat Layanan', group: 'Operasional', prop: 'mail' },
  { id: 'flyer', short: 'Flyer Agen', full: 'Flyer Agen', group: 'Operasional', prop: 'flyer' },
  { id: 'disc', short: 'DISC', full: 'DISC (hasil tes DISC calon PA)', group: 'Operasional', prop: 'chart' },
  { id: 'banner', short: 'Banner', full: 'Banner: Banner, Banner Unit', group: 'Operasional', prop: 'banner' },
  { id: 'messenger-order', short: 'Order', full: 'Smart Messenger: Order masuk', group: 'Smart Messenger', prop: 'helmet' },
  { id: 'messenger', short: 'Nota', full: 'Smart Messenger: Nota', group: 'Smart Messenger', prop: 'helmet' },
  { id: 'jingle', short: 'Jingle', full: 'Jingle Brighton', group: 'Konten portal', prop: 'headphones' },
  { id: 'ultah', short: 'Ulang Tahun', full: 'Ulang tahun agen', group: 'Konten portal', prop: 'cake' },
  { id: 'epigram', short: 'Epigram', full: 'Epigram (ajari bot & pertanyaan baru)', group: 'Konten portal', prop: 'sio' },
  { id: 'finance', short: 'Laporan', full: 'Finance: Laporan (Laporan WS bulanan)', group: 'Finance', prop: 'calc' },
  { id: 'finance-kalkulator', short: 'Kalkulator', full: 'Finance: Kalkulator (komisi, Project Leader & selling)', group: 'Finance', prop: 'calc' },
  { id: 'finance-kpr', short: 'KPR', full: 'Finance: Kalkulator KPR (komisi ditransfer → plafond)', group: 'Finance', prop: 'calc' }
];

export const MENU_BY_ID: Record<string, DeskMenu> = Object.fromEntries(DESK_MENUS.map((m) => [m.id, m]));

/**
 * Route admin → meja. Setiap menu baru WAJIB ditambah di sini, di DESK_MENUS, dan mejanya di office.ts.
 */
export const ROUTE_TO_DESK: Partial<Record<PortalRoute, string>> = {
  'staf-statistik': 'statistik',
  'staf-kantor': 'kantor',
  'staf-kelola-staf': 'kelola',
  'staf-closing-rekap': 'analisis',
  'staf-medpro-rekap': 'analisis',
  'staf-gemini': 'analisis',
  'staf-bc': 'bc',
  'staf-floor-time': 'floortime',
  'staf-training': 'training',
  'staf-training-tracking': 'training',
  'staf-medpro': 'medpro',
  'staf-medpro-input': 'medpro',
  'staf-closing': 'closing',
  'staf-closing-reward': 'closing',
  'staf-wof': 'wof',
  'staf-bright-day': 'brightday',
  'staf-bright-day-hadir': 'brightday',
  'staf-foto-pa': 'fotopa',
  'staf-stiker': 'stiker',
  'staf-surat-layanan': 'surat',
  'staf-flyer': 'flyer',
  'staf-disc': 'disc',
  'staf-laporan-banner': 'banner',
  'staf-banner-unit': 'banner',
  'staf-nota': 'messenger',
  'staf-messenger-order': 'messenger-order',
  'staf-jingle': 'jingle',
  'staf-ulang-tahun': 'ultah',
  'staf-minbur': 'epigram',
  'staf-finance-laporan': 'finance',
  'staf-finance-kalkulator': 'finance-kalkulator',
  'staf-finance-kpr': 'finance-kpr'
};

export function deskForRoute(route: string | null | undefined): string | null {
  return (route && ROUTE_TO_DESK[route as PortalRoute]) || null;
}

export const GROUP_COLOR: Record<KantorGroup, string> = {
  Ringkasan: '#2563eb',
  Operasional: '#c98a00',
  'Smart Messenger': '#ea580c',
  'Konten portal': '#db2777',
  Finance: '#64748b'
};
export const GROUP_TINT: Record<KantorGroup, string> = {
  Ringkasan: 'rgba(37,99,235,.08)',
  Operasional: 'rgba(245,184,0,.12)',
  'Smart Messenger': 'rgba(234,88,12,.09)',
  'Konten portal': 'rgba(219,39,119,.08)',
  Finance: 'rgba(100,116,139,.09)'
};
