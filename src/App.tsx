/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Menu, X, LogIn, LogOut, ShieldCheck, LayoutDashboard, StickyNote } from 'lucide-react';
import { officeAnniversary } from './utils/anniversary';
import { recordVisit } from './services/analytics';
import { todayInJakarta } from './utils/schedule';
import {
  OFFICE_STAFF_CONTACTS,
  OFFICE_IDENTITY,
  WEEKLY_OFFICE_HOURS,
  INITIAL_DEALING_ROOMS,
  INITIAL_FLOORTIME_SHIFTS
} from './data/cibuburData';
import { TodayOverview } from './components/TodayOverview';
import { BusinessManagers } from './components/BusinessManagers';
import { Achievements } from './features/achievements/Achievements';
import { TrainingRoster } from './features/training/TrainingRoster';
import { PropertyInsightPage } from './features/insight/PropertyInsightPage';
import { StaffWhatsAppDirectory } from './components/StaffWhatsAppDirectory';
import { OfficeHoursLocation } from './components/OfficeHoursLocation';
import { Minbur } from './features/minbur/Minbur';
import { MinburAdminPage } from './features/minbur/MinburAdminPage';
import { BrightDayPage } from './features/brightday/BrightDayPage';
import { AttendancePage } from './features/brightday/AttendancePage';
import { ClosingAdminPage } from './features/closing/ClosingAdminPage';
import { WofPage } from './features/wof/WofPage';
import { TrackingPage } from './features/training/TrackingPage';
import { ClosingRecapPage } from './features/closing/ClosingRecapPage';
import { MedproRecapPage } from './features/medpro/MedproRecapPage';
import { ReservationPage } from './components/ReservationPage';
import { AdminShell } from './components/AdminShell';
import { MESSENGER_HOME, MESSENGER_ROUTES, useMyRole } from './features/kantor/role';
import { ValuesBand } from './components/ValuesBand';
import { BrandMark } from './components/BrandMark';

// Alat staf dimuat terpisah agar halaman publik tetap ringan (PDF/ZIP/Excel hanya untuk staf).
const FloorTimeSchedulerPage = lazy(() =>
  import('./features/floortime/FloorTimeSchedulerPage').then((m) => ({ default: m.FloorTimeSchedulerPage }))
);
const PortalStatsPage = lazy(() => import('./features/admin/PortalStatsPage').then((m) => ({ default: m.PortalStatsPage })));
const TrainingPage = lazy(() => import('./features/training/TrainingPage').then((m) => ({ default: m.TrainingPage })));
const MedproPage = lazy(() => import('./features/medpro/MedproPage').then((m) => ({ default: m.MedproPage })));
const JinglePage = lazy(() => import('./features/admin/ContentPages').then((m) => ({ default: m.JinglePage })));
const BirthdayPage = lazy(() => import('./features/admin/ContentPages').then((m) => ({ default: m.BirthdayPage })));
const AiUsagePage = lazy(() => import('./features/aiusage/AiUsagePage').then((m) => ({ default: m.AiUsagePage })));
const NotaInputPage = lazy(() => import('./features/medpro/NotaInputPage').then((m) => ({ default: m.NotaInputPage })));
const ClosingRewardPage = lazy(() => import('./features/closing/ClosingRewardPage').then((m) => ({ default: m.ClosingRewardPage })));
const BcSchedulePage = lazy(() => import('./features/bc/BcSchedulePage').then((m) => ({ default: m.BcSchedulePage })));
// Jingle hanya untuk admin (diputar selama jam kerja); pengunjung tidak memuatnya sama sekali.
const JinglePlayer = lazy(() => import('./components/JinglePlayer').then((m) => ({ default: m.JinglePlayer })));
const FotoPaPage = lazy(() => import('./features/fotopa/FotoPaPage').then((m) => ({ default: m.FotoPaPage })));
const KelolaStafPage = lazy(() => import('./features/kantor/KelolaStafPage').then((m) => ({ default: m.KelolaStafPage })));
const KantorPage = lazy(() => import('./features/kantor/KantorPage').then((m) => ({ default: m.KantorPage })));
const BannerUnitPage = lazy(() => import('./features/banner/BannerUnitPage').then((m) => ({ default: m.BannerUnitPage })));
const FinanceReportPage = lazy(() => import('./features/finance/FinanceReportPage').then((m) => ({ default: m.FinanceReportPage })));
const LaporanBannerPage = lazy(() => import('./features/banner/LaporanBannerPage').then((m) => ({ default: m.LaporanBannerPage })));
const FlyerAgenPage = lazy(() => import('./features/flyer/FlyerAgenPage').then((m) => ({ default: m.FlyerAgenPage })));
const SuratLayananPage = lazy(() => import('./features/surat/SuratLayananPage').then((m) => ({ default: m.SuratLayananPage })));
const StikerNamaPage = lazy(() => import('./features/stiker/StikerNamaPage').then((m) => ({ default: m.StikerNamaPage })));
const StudioPage = lazy(() => import('./features/studio/StudioPage').then((m) => ({ default: m.StudioPage })));
const NotesPage = lazy(() => import('./features/notes/NotesPage').then((m) => ({ default: m.NotesPage })));
const NotaMessengerPage = lazy(() =>
  import('./features/nota/NotaMessengerPage').then((m) => ({ default: m.NotaMessengerPage }))
);
import { LoginDialog } from './components/LoginDialog';
import { LangProvider, LangToggle, useLang } from './i18n/lang';
import { useAutoTranslate } from './i18n/AutoTranslate';
import { AdminProvider, useAdmin } from './hooks/useAdmin';
import { ToastProvider } from './hooks/useToast';
import { isStaffRoute, useHashRoute, type PortalRoute } from './hooks/useHashRoute';
import { FEATURES } from './data/features';
import { AccessibilityMenu } from './features/a11y/AccessibilityMenu';

/** Menu utama (urut kiri ke kanan). Reservasi (Dealing Room) tampil bila fiturnya dinyalakan. */
const NAV_LINKS: { href: string; route: PortalRoute; label: string }[] = [
  { href: '#beranda', route: 'beranda', label: 'Beranda' },
  { href: '#epigram', route: 'epigram', label: 'Epigram' },
  { href: '#floortime', route: 'floortime', label: 'Floor Time' },
  { href: '#insight-properti', route: 'insight-properti', label: 'Wawasan' },
  { href: '#business-manager', route: 'business-manager', label: 'Pemimpin' },
  ...(FEATURES.dealingRoom ? [{ href: '#dealing-room', route: 'dealing-room' as PortalRoute, label: 'Reservasi' }] : [])
];

export default function App() {
  return (
    <AdminProvider>
      <ToastProvider>
        <LangProvider>
          <PortalApp />
        </LangProvider>
      </ToastProvider>
    </AdminProvider>
  );
}

function PortalApp() {
  const { isAdmin, session, signOut } = useAdmin();
  // Peran Messenger: hanya menu Messenger; setelah login langsung ke Nota Smart Messenger.
  const role = useMyRole();
  const messenger = isAdmin && role === 'messenger';
  const adminHome = messenger ? `#${MESSENGER_HOME}` : '#staf-statistik';
  const { route } = useHashRoute();
  useEffect(() => {
    if (!messenger || !session) return;
    const key = `portal-cibubur:messenger-landed:${session.email.toLowerCase()}`;
    let landed = false;
    try {
      landed = window.sessionStorage.getItem(key) === '1';
      window.sessionStorage.setItem(key, '1');
    } catch {
      /* sessionStorage tidak tersedia */
    }
    const blocked = route === 'notes' || (isStaffRoute(route) && !MESSENGER_ROUTES.has(route));
    if (!landed || blocked) window.location.replace(`#${MESSENGER_HOME}`);
  }, [messenger, session, route]);
  const [loginOpen, setLoginOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const handleCloseLogin = useCallback(() => setLoginOpen(false), []);
  const { lang } = useLang();
  const onStaffRoute = isStaffRoute(route);
  const onNotes = route === 'notes';
  const onStudio = route === 'epigram';
  // Terjemahan hanya untuk dashboard publik; area admin & Notes tetap Bahasa Indonesia.
  useAutoTranslate(lang === 'en' && !onStaffRoute && !onNotes);

  // Menu header yang menyala mengikuti bagian beranda yang sedang tampil.

  // Tutup menu HP setiap kali berpindah halaman.
  useEffect(() => setMobileMenuOpen(false), [route]);

  // Header pengunjung berubah menjadi kapsul (pil) di tengah saat halaman di-scroll ke bawah.
  const visitorRoute = !onStaffRoute && !onNotes;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!visitorRoute) {
      setScrolled(false);
      return;
    }
    // Ambang ganda supaya tidak berkedip di sekitar batas.
    const onScroll = () => setScrolled((prev) => (prev ? window.scrollY > 8 : window.scrollY > 40));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [visitorRoute]);
  const pill = visitorRoute && scrolled;

  // Statistik: catat halaman yang dibuka (sekali per halaman per sesi browser).
  useEffect(() => {
    void recordVisit(route);
  }, [route]);

  const opsStaff = OFFICE_STAFF_CONTACTS[0];

  // Latar kaca + cincin: halaman publik (beranda, Epigram, Insight Properti, Business Manager, Floor Time / Dealing Room).
  const onHome =
    route === 'beranda' || onStudio || route === 'floortime' || route === 'dealing-room' || route === 'insight-properti' || route === 'business-manager';

  return (
    <div className={`min-h-screen flex flex-col text-slate-900 ${onHome ? 'relative isolate' : 'bg-white'}`}>
      {onHome && (
        <div aria-hidden="true" className="glass-bg">
          <span className="glass-blob glass-blob-1" />
          <span className="glass-blob glass-blob-2" />
          <span className="glass-blob glass-blob-3" />
        </div>
      )}
      {onHome && (
        <div aria-hidden="true" className="glass-rings">
          <span className="glass-ring glass-ring-1" />
          {/* Halaman selain beranda pendek: cincin lain bisa bertabrakan, jadi cukup satu. */}
          {route === 'beranda' && (
            <>
              <span className="glass-ring glass-ring-2" />
              <span className="glass-ring glass-ring-3" />
              <span className="glass-ring glass-ring-4" />
            </>
          )}
        </div>
      )}
      <header
        className={`site-header sticky top-0 z-40 border-b ${
          pill
            ? 'is-pill border-transparent bg-transparent px-3 pt-2.5'
            : onHome
              ? 'bg-white/60 backdrop-blur-xl backdrop-saturate-150 border-white/80'
              : 'bg-white/95 backdrop-blur border-slate-200'
        }`}
      >
        <div
          className={`site-header-bar mx-auto flex items-center justify-between gap-4 ${
            pill
              ? 'max-w-[1040px] rounded-[32px] bg-white/80 backdrop-blur-xl backdrop-saturate-150 ring-1 ring-white/90 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)] px-4 sm:px-5 py-2'
              : 'max-w-[1140px] rounded-none px-4 sm:px-6 py-3'
          }`}
        >
          <a href="#beranda" aria-label="Brighton HUB Cibubur — beranda" className="shrink-0">
            <BrandMark />
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 whitespace-nowrap text-sm font-semibold text-slate-600"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                aria-current={route === link.route ? 'page' : undefined}
                className={`nav-pill ${route === link.route ? 'nav-pill-on' : ''}`}
              >
                {link.label}
              </a>
            ))}
            {isAdmin && (
              <a
                href={adminHome}
                title="Area admin"
                aria-label="Area admin"
                aria-current={isStaffRoute(route) ? 'page' : undefined}
                className={`nav-icon ml-1 ${isStaffRoute(route) ? 'nav-pill-on' : ''}`}
              >
                <LayoutDashboard className={`w-4 h-4 ${isStaffRoute(route) ? 'text-slate-950' : 'text-amber-600'}`} />
                <span className="sr-only">Area admin</span>
              </a>
            )}
            {isAdmin && !messenger && (
              <a
                href="#notes"
                title="Notes"
                aria-label="Notes"
                aria-current={onNotes ? 'page' : undefined}
                className={`nav-icon ${onNotes ? 'nav-pill-on' : ''}`}
              >
                <StickyNote className={`w-4 h-4 ${onNotes ? 'text-slate-950' : 'text-amber-600'}`} />
                <span className="sr-only">Notes</span>
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <AccessibilityMenu enabled={!onStaffRoute && !onNotes} />
            {!onStaffRoute && !onNotes && <LangToggle />}
            {isAdmin ? (
              <button
                type="button"
                onClick={() => void signOut()}
                title={`Masuk sebagai ${session?.email ?? 'admin'}`}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 ring-1 ring-emerald-200 rounded-lg transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Out
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              className="lg:hidden p-2 text-slate-700 hover:text-slate-950 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi seluler"
            className={`lg:hidden bg-white px-4 py-3 flex flex-col text-sm font-semibold text-slate-700 ${
              pill ? 'mx-auto mt-2 max-w-[1040px] rounded-3xl shadow-lg ring-1 ring-slate-200' : 'border-t border-slate-200'
            }`}
          >
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setMobileMenuOpen(false)} className="py-2 hover:text-slate-950">
                {link.label}
              </a>
            ))}
            {isAdmin && (
              <a
                href={adminHome}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 inline-flex items-center gap-2 hover:text-slate-950"
              >
                <LayoutDashboard className="w-4 h-4 text-amber-600" />
                Area admin
              </a>
            )}
            {isAdmin && !messenger && (
              <a
                href="#notes"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 inline-flex items-center gap-2 hover:text-slate-950"
              >
                <StickyNote className="w-4 h-4 text-amber-600" />
                Notes
              </a>
            )}
            <div className="mt-2 pt-2 border-t border-slate-100 flex flex-col">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void signOut();
                  }}
                  className="py-2 text-left text-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar dari mode admin
                </button>
              ) : null}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {route === 'beranda' ? (
          <>
            <TodayOverview />
            <Achievements />
            <TrainingRoster />
            <StaffWhatsAppDirectory />
            <OfficeHoursLocation weeklyHours={WEEKLY_OFFICE_HOURS} />
          </>
        ) : route === 'insight-properti' ? (
          <PropertyInsightPage />
        ) : route === 'business-manager' ? (
          <BusinessManagers />
        ) : onStudio ? (
          <Suspense fallback={<div className="min-h-[60vh]" aria-label="Memuat" />}>
            <StudioPage />
          </Suspense>
        ) : onNotes ? (
          isAdmin ? (
            <Suspense fallback={<div className="min-h-[60vh]" aria-label="Memuat" />}>
              <NotesPage />
            </Suspense>
          ) : (
            <StaffOnly onLogin={() => setLoginOpen(true)} />
          )
        ) : isStaffRoute(route) ? (
          isAdmin ? (
            <AdminShell route={route} email={session?.email ?? null}>
              <Suspense
                fallback={
                  <div className="max-w-[1140px] mx-auto px-6 py-12 space-y-3 animate-pulse" aria-label="Memuat">
                    <div className="h-7 w-56 rounded bg-slate-200" />
                    <div className="h-4 w-80 rounded bg-slate-200" />
                    <div className="h-48 rounded-2xl bg-slate-200/70" />
                  </div>
                }
              >
                <StaffPage route={route} />
              </Suspense>
            </AdminShell>
          ) : (
            <StaffOnly onLogin={() => setLoginOpen(true)} />
          )
        ) : (
          <ReservationPage
            key={route}
            view={route}
            initialRooms={INITIAL_DEALING_ROOMS}
            initialShifts={INITIAL_FLOORTIME_SHIFTS}
            weeklyHours={WEEKLY_OFFICE_HOURS}
            opsContact={opsStaff}
          />
        )}
      </main>

      <LoginDialog open={loginOpen} onClose={handleCloseLogin} />

      <SiteFooter isAdmin={isAdmin} onLogin={() => setLoginOpen(true)} glass={onHome} staff={isStaffRoute(route)} />
      {isAdmin && (
        <Suspense fallback={null}>
          <JinglePlayer />
        </Suspense>
      )}
      {!isStaffRoute(route) && !onNotes && !onStudio && <Minbur />}
    </div>
  );
}

/** Pesan untuk halaman khusus staf saat belum login. */
function StaffOnly({ onLogin }: { onLogin: () => void }) {
  return (
    <section className="bg-stone-50 min-h-[60vh] py-16">
      <div className="max-w-md mx-auto px-6 text-center">
        <h1 className="text-2xl font-bold text-slate-950">Khusus staf kantor</h1>
        <p className="mt-2 text-sm text-slate-600">Masuk sebagai admin untuk membuka halaman ini.</p>
        <button
          type="button"
          onClick={onLogin}
          className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          Masuk staf
        </button>
      </div>
    </section>
  );
}

/** Halaman di area admin sesuai rute. */
function StaffPage({ route }: { route: PortalRoute }) {
  switch (route) {
    case 'staf-floor-time':
      return <FloorTimeSchedulerPage />;
    case 'staf-nota':
      return <NotaMessengerPage />;
    case 'staf-training':
      return <TrainingPage />;
    case 'staf-medpro':
      return <MedproPage />;
    case 'staf-jingle':
      return <JinglePage />;
    case 'staf-ulang-tahun':
      return <BirthdayPage />;
    case 'staf-minbur':
      return <MinburAdminPage />;
    case 'staf-bc':
      return <BcSchedulePage />;
    case 'staf-closing-reward':
      return <ClosingRewardPage />;
    case 'staf-medpro-input':
      return <NotaInputPage />;
    case 'staf-gemini':
      return <AiUsagePage />;
    case 'staf-foto-pa':
      return <FotoPaPage />;
    case 'staf-stiker':
      return <StikerNamaPage />;
    case 'staf-surat-layanan':
      return <SuratLayananPage />;
    case 'staf-flyer':
      return <FlyerAgenPage />;
    case 'staf-laporan-banner':
      return <LaporanBannerPage />;
    case 'staf-banner-unit':
      return <BannerUnitPage />;
    case 'staf-finance-laporan':
      return <FinanceReportPage />;
    case 'staf-kantor':
      return <KantorPage />;
    case 'staf-kelola-staf':
      return <KelolaStafPage />;
    case 'staf-bright-day':
      return <BrightDayPage />;
    case 'staf-bright-day-hadir':
      return <AttendancePage />;
    case 'staf-closing':
      return <ClosingAdminPage />;
    case 'staf-wof':
      return <WofPage />;
    case 'staf-training-tracking':
      return <TrackingPage />;
    case 'staf-closing-rekap':
      return <ClosingRecapPage />;
    case 'staf-medpro-rekap':
      return <MedproRecapPage />;
    default:
      return <PortalStatsPage />;
  }
}

/** Footer: identitas kantor + tanggal berdiri. Pengunjung: baris tipis; area admin: semboyan staf CHASE. */
function SiteFooter({ isAdmin, onLogin, glass, staff }: { isAdmin: boolean; onLogin: () => void; glass?: boolean; staff?: boolean }) {
  const today = todayInJakarta();
  const anniv = officeAnniversary(OFFICE_IDENTITY.foundedDate, today);
  const copyright = (
    <span>
      © {today.slice(0, 4)} Centrum Cibubur
    </span>
  );
  const login = !isAdmin && (
    <button type="button" onClick={onLogin} className="inline-flex items-center gap-1 font-semibold text-neutral-900 hover:text-black cursor-pointer">
      <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
      Masuk staf
    </button>
  );
  /* Info ulang tahun kantor hanya tampil seminggu menjelang & pada harinya. */
  const annivNote = (anniv.isToday || anniv.daysUntil <= 7) && (
    <span className={anniv.isToday ? 'font-semibold text-amber-800' : undefined}>
      {anniv.isToday
        ? `Hari ini ulang tahun ke-${anniv.age} kantor`
        : `Berdiri sejak 3 Mei 2023 · ulang tahun ke-${anniv.nextAge} ${anniv.daysUntil === 1 ? 'besok' : `${anniv.daysUntil} hari lagi`}`}
    </span>
  );

  if (!staff) {
    return (
      <footer className={glass ? 'border-t border-white/80' : 'border-t border-slate-200'}>
        {/* Di HP digeser ke kanan supaya tidak tertutup tombol bulat melayang di kiri bawah. */}
        <div className="max-w-[1140px] mx-auto pl-[68px] pr-3 py-4 sm:px-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-700">
          {copyright}
          {login}
          {annivNote}
        </div>
      </footer>
    );
  }

  return (
    <footer className={glass ? 'border-t border-white/80' : 'border-t border-slate-200'}>
      {/* Semboyan staf CHASE paling bawah halaman admin; baris info ada di dalam pitanya. */}
      <ValuesBand>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-neutral-800">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {copyright}
            {login}
          </p>
          {annivNote && <p className="inline-flex items-center gap-1.5">{annivNote}</p>}
        </div>
      </ValuesBand>
    </footer>
  );
}
