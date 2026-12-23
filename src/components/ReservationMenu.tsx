import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Calendar, Users, CalendarRange, Receipt, TrendingUp, Music, Cake, GraduationCap, Flag, MessageCircle, ClipboardCheck, Trophy, Gift, FileSearch, CalendarClock, ScanLine, Sparkles, ImagePlus, Tag, Building2, UserCog, Mail, LayoutTemplate, FileSpreadsheet, Calculator, Inbox, Percent, Landmark, ChartLine } from 'lucide-react';
import type { PortalRoute } from '../hooks/useHashRoute';

import { FEATURES } from '../data/features';

const ALL_RESERVATION_LINKS = [
  {
    href: '#dealing-room',
    route: 'dealing-room' as PortalRoute,
    label: 'Dealing Room',
    hint: 'Pesan ruang diskusi klien',
    Icon: Calendar
  },
  {
    href: '#floortime',
    route: 'floortime' as PortalRoute,
    label: 'Floor Time',
    hint: 'Daftar jaga kantor',
    Icon: Users
  }
];

/** Menu reservasi yang aktif (Dealing Room bisa disembunyikan lewat FEATURES). */
export const RESERVATION_LINKS = ALL_RESERVATION_LINKS.filter((l) => FEATURES.dealingRoom || l.route !== 'dealing-room');

/** Menu area admin (sidebar), dikelompokkan. Hanya tampil setelah login admin. */
export const STAFF_LINKS = [
  {
    group: 'Ringkasan',
    href: '#staf-statistik',
    route: 'staf-statistik' as PortalRoute,
    label: 'Statistik portal',
    hint: 'Kunjungan, jam ramai & perangkat',
    Icon: TrendingUp
  },
  {
    group: 'Ringkasan',
    href: '#staf-kantor',
    route: 'staf-kantor' as PortalRoute,
    label: 'Kantor',
    hint: 'Denah kantor & siapa di mana',
    Icon: Building2,
    /** Hanya tampil untuk super admin (uji coba). */
    superOnly: true
  },
  {
    group: 'Ringkasan',
    href: '#staf-kelola-staf',
    route: 'staf-kelola-staf' as PortalRoute,
    label: 'Kelola staf',
    hint: 'Daftarkan & kelola akun admin',
    Icon: UserCog,
    superOnly: true
  },
  {
    group: 'Ringkasan',
    parent: 'Analisis',
    href: '#staf-closing-rekap',
    route: 'staf-closing-rekap' as PortalRoute,
    label: 'Rekap Closing',
    hint: 'Grafik & Excel per tahun',
    Icon: Trophy
  },
  {
    group: 'Ringkasan',
    parent: 'Analisis',
    href: '#staf-medpro-rekap',
    route: 'staf-medpro-rekap' as PortalRoute,
    label: 'Rekap Medpro',
    hint: 'Biaya banner, branding & drop',
    Icon: Flag
  },
  {
    group: 'Ringkasan',
    parent: 'Analisis',
    href: '#staf-gemini',
    route: 'staf-gemini' as PortalRoute,
    label: 'Penggunaan Gemini',
    hint: 'Jatah harian, status & pertanyaan',
    Icon: Sparkles
  },
  {
    group: 'Operasional',
    href: '#staf-bc',
    route: 'staf-bc' as PortalRoute,
    label: 'BC Terjadwal',
    hint: 'Jadwalkan BC & kirim satu sentuhan',
    Icon: CalendarClock
  },
  {
    group: 'Operasional',
    href: '#staf-floor-time',
    route: 'staf-floor-time' as PortalRoute,
    label: 'Floor Time Scheduler',
    hint: 'Buat, terbitkan & kelola jadwal',
    Icon: CalendarRange
  },
  {
    group: 'Smart Messenger',
    href: '#staf-messenger-order',
    route: 'staf-messenger-order' as PortalRoute,
    label: 'Order masuk',
    hint: 'Semua order dari Google Form',
    Icon: Inbox
  },
  {
    group: 'Smart Messenger',
    href: '#staf-nota',
    route: 'staf-nota' as PortalRoute,
    label: 'Nota',
    hint: 'Rute Google Maps, hitung & unduh nota',
    Icon: Receipt
  },
  {
    group: 'Operasional',
    parent: 'Training Brighton',
    href: '#staf-training',
    route: 'staf-training' as PortalRoute,
    label: 'Rekap nilai & BC',
    hint: 'Rekap nilai & BC pengingat',
    Icon: GraduationCap
  },
  {
    group: 'Operasional',
    parent: 'Training Brighton',
    href: '#staf-training-tracking',
    route: 'staf-training-tracking' as PortalRoute,
    label: 'Tracking Nilai',
    hint: 'Cocokkan nilai dari rekap pusat',
    Icon: FileSearch
  },
  {
    group: 'Operasional',
    parent: 'Nota Medpro',
    href: '#staf-medpro',
    route: 'staf-medpro' as PortalRoute,
    label: 'Data nota',
    hint: 'Banner, alat branding & drop',
    Icon: Flag
  },
  {
    group: 'Operasional',
    parent: 'Nota Medpro',
    href: '#staf-medpro-input',
    route: 'staf-medpro-input' as PortalRoute,
    label: 'Input nota',
    hint: 'Foto nota → dibagi per baris',
    Icon: ScanLine
  },
  {
    group: 'Operasional',
    parent: 'Closing',
    href: '#staf-closing',
    route: 'staf-closing' as PortalRoute,
    label: 'Data closing',
    hint: 'Flyer & info closing',
    Icon: Trophy
  },
  {
    group: 'Operasional',
    parent: 'Closing',
    href: '#staf-closing-reward',
    route: 'staf-closing-reward' as PortalRoute,
    label: 'Closing Reward',
    hint: 'Klaim reward booster (Agu–Des)',
    Icon: Gift
  },
  {
    group: 'Operasional',
    href: '#staf-wof',
    route: 'staf-wof' as PortalRoute,
    label: 'WOF',
    hint: 'Closing di bulan ulang tahun',
    Icon: Gift
  },
  {
    group: 'Operasional',
    parent: 'Bright Day',
    href: '#staf-bright-day-hadir',
    route: 'staf-bright-day-hadir' as PortalRoute,
    label: 'Daftar hadir',
    hint: 'Daftar hadir tamu & PA',
    Icon: Users
  },
  {
    group: 'Operasional',
    parent: 'Bright Day',
    href: '#staf-bright-day',
    route: 'staf-bright-day' as PortalRoute,
    label: 'Report',
    hint: 'Checklist, laporan & foto acara',
    Icon: ClipboardCheck
  },

  {
    group: 'Operasional',
    href: '#staf-foto-pa',
    route: 'staf-foto-pa' as PortalRoute,
    label: 'Foto PA',
    hint: 'Hapus & ganti latar kuning',
    Icon: ImagePlus
  },
  {
    group: 'Operasional',
    href: '#staf-stiker',
    route: 'staf-stiker' as PortalRoute,
    label: 'Stiker Nama',
    hint: 'PDF F4 siap cetak, 41 stiker',
    Icon: Tag
  },
  {
    group: 'Operasional',
    href: '#staf-surat-layanan',
    route: 'staf-surat-layanan' as PortalRoute,
    label: 'Surat Layanan',
    hint: 'Surat perkenalan layanan Brighton',
    Icon: Mail
  },
  {
    group: 'Operasional',
    href: '#staf-flyer',
    route: 'staf-flyer' as PortalRoute,
    label: 'Flyer Agen',
    Icon: LayoutTemplate
  },
  {
    group: 'Operasional',
    href: '#staf-disc',
    route: 'staf-disc' as PortalRoute,
    label: 'DISC',
    hint: 'Cari nama → hasil tes DISC',
    Icon: ChartLine
  },
  {
    group: 'Operasional',
    parent: 'Report Banner',
    href: '#staf-laporan-banner',
    route: 'staf-laporan-banner' as PortalRoute,
    label: 'Banner',
    hint: 'Excel request banner → PDF cek stok',
    Icon: FileSpreadsheet
  },
  {
    group: 'Operasional',
    parent: 'Report Banner',
    href: '#staf-banner-unit',
    route: 'staf-banner-unit' as PortalRoute,
    label: 'Banner Unit',
    hint: 'Report banner per bisnis unit',
    Icon: Building2
  },
  {
    group: 'Finance',
    href: '#staf-finance-laporan',
    route: 'staf-finance-laporan' as PortalRoute,
    label: 'Laporan',
    hint: 'Laporan bulanan',
    Icon: Calculator
  },
  {
    group: 'Finance',
    href: '#staf-finance-kalkulator',
    route: 'staf-finance-kalkulator' as PortalRoute,
    label: 'Kalkulator',
    hint: 'Komisi, Project Leader & selling',
    Icon: Percent
  },
  {
    group: 'Finance',
    href: '#staf-finance-kpr',
    route: 'staf-finance-kpr' as PortalRoute,
    label: 'Kalkulator KPR',
    hint: 'Komisi ditransfer → plafond KPR',
    Icon: Landmark
  },

  {
    group: 'Konten portal',
    href: '#staf-jingle',
    route: 'staf-jingle' as PortalRoute,
    label: 'Jingle Brighton',
    hint: 'Tambah & hapus lagu',
    Icon: Music
  },
  {
    group: 'Konten portal',
    href: '#staf-ulang-tahun',
    route: 'staf-ulang-tahun' as PortalRoute,
    label: 'Ulang tahun agen',
    hint: 'Unggah data bulanan',
    Icon: Cake
  },
  {
    group: 'Konten portal',
    href: '#staf-minbur',
    route: 'staf-minbur' as PortalRoute,
    label: 'Epigram',
    hint: 'Ajari bot & pertanyaan baru',
    Icon: MessageCircle
  }
];

type MenuLink = (typeof ALL_RESERVATION_LINKS)[number];

/** Menu "Reservasi" di header dengan sub menu Dealing Room & Floortime. */
export const ReservationMenu: React.FC<{ route: PortalRoute }> = ({ route }) =>
  RESERVATION_LINKS.length === 1 ? (
    <a
      href={RESERVATION_LINKS[0].href}
      aria-current={route === RESERVATION_LINKS[0].route ? 'page' : undefined}
      className={`nav-pill ${route === RESERVATION_LINKS[0].route ? 'nav-pill-on' : ''}`}
    >
      {RESERVATION_LINKS[0].label}
    </a>
  ) : (
    <NavMenu label="Reservasi" links={RESERVATION_LINKS} route={route} />
  );

/** Dropdown navigasi header dengan beberapa sub menu. */
export const NavMenu: React.FC<{ label: string; links: MenuLink[]; route: PortalRoute }> = ({
  label,
  links,
  route
}) => {
  const [open, setOpen] = useState<boolean>(false);
  const ref = useRef<HTMLDivElement>(null);
  const isActive = links.some((l) => l.route === route);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`nav-pill gap-1 cursor-pointer ${isActive ? 'nav-pill-on' : ''}`}
      >
        {label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-1/2 -translate-x-1/2 top-full mt-3 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
        >
          {links.map(({ href, route: r, label: itemLabel, hint, Icon }) => (
            <a
              key={href}
              role="menuitem"
              href={href}
              onClick={() => setOpen(false)}
              className={`flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-stone-50 ${
                route === r ? 'bg-amber-50' : ''
              }`}
            >
              <Icon className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{itemLabel}</span>
                <span className="block text-xs font-normal text-slate-500">{hint}</span>
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
};
