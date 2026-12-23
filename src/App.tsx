/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Menu, X, LogIn, LogOut, ShieldCheck, LayoutDashboard, StickyNote, House, WandSparkles, CalendarClock, TrendingUp, Crown } from 'lucide-react';
import { useDisplaySettings } from './hooks/useDisplaySettings';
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
import { BirthdayReminder } from './components/BirthdayReminder';
import { inDevelopmentFor, MAIN_OFFICE } from './features/office/office';
import { useMyOffice } from './features/office/officeStore';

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
const CommissionCalculatorPage = lazy(() =>
  import('./features/finance/CommissionCalculatorPage').then((m) => ({ default: m.CommissionCalculatorPage }))
);
const KprCalculatorPage = lazy(() => import('./features/finance/KprCalculatorPage').then((m) => ({ default: m.KprCalculatorPage })));
const FinanceReportPage = lazy(() => import('./features/finance/FinanceReportPage').then((m) => ({ default: m.FinanceReportPage })));
const LaporanBannerPage = lazy(() => import('./features/banner/LaporanBannerPage').then((m) => ({ default: m.LaporanBannerPage })));
const DiscPage = lazy(() => import('./features/disc/DiscPage').then((m) => ({ default: m.DiscPage })));
const FlyerAgenPage = lazy(() => import('./features/flyer/FlyerAgenPage').then((m) => ({ default: m.FlyerAgenPage })));
const SuratLayananPage = lazy(() => import('./features/surat/SuratLayananPage').then((m) => ({ default: m.SuratLayananPage })));
const StikerNamaPage = lazy(() => import('./features/stiker/StikerNamaPage').then((m) => ({ default: m.StikerNamaPage })));
const StudioPage = lazy(() => import('./features/studio/StudioPage').then((m) => ({ default: m.StudioPage })));
const NotesPage = lazy(() => import('./features/notes/NotesPage').then((m) => ({ default: m.NotesPage })));
const OrderMasukPage = lazy(() => import('./features/nota/OrderMasukPage').then((m) => ({ default: m.OrderMasukPage })));
const NotaMessengerPage = lazy(() =>
  import('./features/nota/NotaMessengerPage').then((m) => ({ default: m.NotaMessengerPage }))
);
import { LoginDialog, LoginForm } from './components/LoginDialog';
import { LangProvider, LangToggle, useLang } from './i18n/lang';
import { useAutoTranslate } from './i18n/AutoTranslate';
import { AdminProvider, useAdmin } from './hooks/useAdmin';
import { ToastProvider } from './hooks/useToast';
import { isStaffRoute, useHashRoute, type PortalRoute } from './hooks/useHashRoute';
import { FEATURES } from './data/features';
import { AccessibilityMenu } from './features/a11y/AccessibilityMenu';

/** Menu utama (urut kiri ke kanan). Reservasi (Dealing Room) tampil bila fiturnya dinyalakan. */
/** Ikon menu untuk bar bawah di HP. */
const NAV_ICONS: Partial<Record<PortalRoute, typeof House>> = {
  beranda: House,
  epigram: WandSparkles,
  floortime: CalendarClock,
  'insight-properti': TrendingUp,
  'business-manager': Crown
};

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
  // Di HP (layar < 768px) menu pindah ke bar bawah, jadi header tidak berubah menjadi pil.
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.matchMedia('(min-width: 768px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const pill = visitorRoute && scrolled && wide;
  const display = useDisplaySettings();

  // Statistik: catat halaman yang dibuka (sekali per halaman per sesi browser).
  useEffect(() => {
    void recordVisit(route);
  }, [route]);

  // Multi kantor: kantor selain Cibubur tidak punya halaman pengunjung, hanya area admin.
  const office = useMyOffice();
  const branch = isAdmin && office !== null && office.office !== MAIN_OFFICE;
  const onLoginPath = typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/login';
  const branchHome = '#staf-bc';
  useEffect(() => {
    // Sudah masuk di /login: buka area admin kantornya.
    if (onLoginPath && isAdmin && office !== null) window.location.replace(`/${branch ? branchHome : adminHome}`);
  }, [onLoginPath, isAdmin, office, branch, adminHome]);
  useEffect(() => {
    if (branch && !isStaffRoute(route)) window.location.replace(branchHome);
  }, [branch, route]);
  const signOutTo = useCallback(async () => {
    const toLogin = branch;
    await signOut();
    if (toLogin) window.location.replace('/login');
  }, [branch, signOut]);

  if (onLoginPath && !isAdmin) {
    return (
      <div className="min-h-screen grid place-items-center bg-stone-50 p-4">
        <div className="w-full max-w-sm">
          <BrandMark className="mb-5" sub="PORTAL ADMIN" />
          <LoginForm onDone={() => undefined} className="!shadow-xl" />
        </div>
      </div>
    );
  }
  if (isAdmin && (office === null || (onLoginPath && office !== null))) {
    return <div className="min-h-screen bg-stone-50" aria-label="Memuat" />;
  }
  if (branch) {
    // Area admin kantor lain: header ringkas (merek, kantor, keluar) + menu admin.
    return (
      <div className="min-h-screen flex flex-col bg-white text-slate-900">
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1140px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <a href={branchHome} aria-label={`${office.name} — area admin`} className="flex min-w-0 items-center gap-3">
              <BrandMark sub={office.name.replace(/^brighton\s+/i, '').toUpperCase()} />
            </a>
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden truncate text-xs font-semibold text-slate-600 sm:block">{office.name}</span>
              <button
                type="button"
                onClick={() => void signOutTo()}
                title={`Masuk sebagai ${session?.email ?? 'admin'}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 ring-1 ring-emerald-200 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </div>
        </header>
        {/* Pengingat ulang tahun agen kantor ini (data ulang tahun terpisah per kantor). */}
        <div className="mx-auto w-full max-w-[1140px] px-4 sm:px-6 empty:hidden">
          <BirthdayReminder today={todayInJakarta()} />
        </div>
        <main className="flex-1">
          {isStaffRoute(route) && (
            <AdminShell route={route} email={session?.email ?? null}>
              <Suspense fallback={<div className="min-h-[60vh]" aria-label="Memuat" />}>
                <StaffPage route={route} />
              </Suspense>
            </AdminShell>
          )}
        </main>
        {/* Jingle bersama (dikelola super admin) ikut diputar di kantor lain. */}
        {!messenger && (
          <Suspense fallback={null}>
            <JinglePlayer raised={false} />
          </Suspense>
        )}
      </div>
    );
  }

  const opsStaff = OFFICE_STAFF_CONTACTS[0];

  // Latar kaca + cincin: halaman publik (beranda, Epigram, Insight Properti, Business Manager, Floor Time / Dealing Room).
  const onHome =
    route === 'beranda' || onStudio || route === 'floortime' || route === 'dealing-room' || route === 'insight-properti' || route === 'business-manager';

  return (
    <div
      className={`min-h-screen flex flex-col text-slate-900 ${onHome ? 'relative isolate' : 'bg-white'} ${
        visitorRoute ? 'pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0' : ''
      }`}
    >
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
              className={`${visitorRoute && !isAdmin ? 'hidden md:inline-flex' : ''} lg:hidden p-2 text-slate-700 hover:text-slate-950 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer`}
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
      {/* Jingle hanya untuk operasional; akun messenger tidak memutarnya. */}
      {isAdmin && !messenger && (
        <Suspense fallback={null}>
          <JinglePlayer raised={visitorRoute} />
        </Suspense>
      )}
      {display.mascot && !isStaffRoute(route) && !onNotes && !onStudio && <Minbur />}
      {visitorRoute && <MobileTabBar route={route} />}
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

/** Kantor lain: menu yang belum siap tampil sebagai "dalam pengembangan", tanpa memuat data kantor utama. */
function StaffPage({ route }: { route: PortalRoute }) {
  const office = useMyOffice();
  if (office && inDevelopmentFor(office.office, route)) return <InDevelopmentPage route={route} officeName={office.name} />;
  return <StaffPageContent route={route} />;
}

function InDevelopmentPage({ route, officeName }: { route: PortalRoute; officeName: string }) {
  const title = route === 'staf-nota' ? 'Nota Smart Messenger' : 'Order Smart Messenger';
  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Smart Messenger</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">{title}</h1>
        <div className="mt-6 rounded-2xl bg-white p-6 ring-1 ring-slate-200">
          <p className="text-sm font-bold text-slate-950">Dalam pengembangan</p>
          <p className="mt-1 text-sm text-slate-600">Menu ini sedang dikembangkan untuk {officeName}.</p>
        </div>
      </div>
    </section>
  );
}

/** Halaman di area admin sesuai rute. */
function StaffPageContent({ route }: { route: PortalRoute }) {
  switch (route) {
    case 'staf-floor-time':
      return <FloorTimeSchedulerPage />;
    case 'staf-nota':
      return <NotaMessengerPage />;
    case 'staf-messenger-order':
      return <OrderMasukPage />;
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
    case 'staf-disc':
      return <DiscPage />;
    case 'staf-laporan-banner':
      return <LaporanBannerPage />;
    case 'staf-banner-unit':
      return <BannerUnitPage />;
    case 'staf-finance-laporan':
      return <FinanceReportPage />;
    case 'staf-finance-kalkulator':
      return <CommissionCalculatorPage />;
    case 'staf-finance-kpr':
      return <KprCalculatorPage />;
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
      © {today.slice(0, 4)} Satu Portal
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
        {/* Rata tengah; di HP diberi jarak kiri-kanan supaya tidak tertutup tombol bulat melayang. */}
        <div className="max-w-[1140px] mx-auto px-[68px] py-4 sm:px-6 flex flex-wrap items-center justify-center text-center gap-x-3 gap-y-1 text-xs text-neutral-700">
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
        <div className="flex flex-col items-center gap-1 text-center text-xs text-neutral-800">
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            {copyright}
            {login}
          </p>
          {annivNote && <p className="inline-flex items-center gap-1.5">{annivNote}</p>}
        </div>
      </ValuesBand>
    </footer>
  );
}

/** Bar menu bawah untuk HP (halaman pengunjung); tablet & PC memakai header pil. */
function MobileTabBar({ route }: { route: PortalRoute }) {
  return (
    <nav
      aria-label="Menu utama"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-amber-100 bg-white/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.25)] backdrop-blur-xl backdrop-saturate-150"
    >
      <ul className="mx-auto grid max-w-[480px] grid-cols-5 px-1.5 pt-1.5 pb-1">
        {NAV_LINKS.slice(0, 5).map((link) => {
          const Icon = NAV_ICONS[link.route] ?? House;
          const on = route === link.route;
          return (
            <li key={link.href}>
              <a
                href={link.href}
                aria-current={on ? 'page' : undefined}
                className="group flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold leading-tight text-slate-500 active:scale-95 transition"
              >
                <span
                  className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${
                    on ? 'bg-amber-300 text-slate-950' : 'text-slate-500 group-hover:bg-amber-50 group-hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className={on ? 'text-slate-950' : ''}>{link.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
