import React, { useState } from 'react';
import { useAdmin } from '../hooks/useAdmin';
import { ArrowUpRight, Cake, CalendarPlus, FilePen, Send, type LucideIcon } from 'lucide-react';
import { FloorTimeTodayCard } from './dashboard/FloorTimeTodayCard';
import { DealingRoomTodayCard } from './dashboard/DealingRoomTodayCard';
import { FEATURES } from '../data/features';
import { OFFICE_IDENTITY } from '../data/cibuburData';
import { AnnouncementsCard } from './AnnouncementsCard';
import { BirthdayReminder } from './BirthdayReminder';
import { DateClock } from './LiveClock';
import { ClosingShowcase } from '../features/closing/ClosingShowcase';
import { officeAnniversary } from '../utils/anniversary';
import { useJakartaClock } from '../hooks/useJakartaClock';
import {
  minutesNowInJakarta,
  todayInJakarta
} from '../utils/schedule';

export const TodayOverview: React.FC = () => {
  const now = useJakartaClock();
  const today = todayInJakarta(now);
  const anniv = officeAnniversary(OFFICE_IDENTITY.foundedDate, today);

  const minutesNow = minutesNowInJakarta(now);
  const { isAdmin } = useAdmin();
  const [announcementCount, setAnnouncementCount] = useState<number>(0);
  const showAnnouncements = isAdmin || announcementCount > 0;
  const cards = 1 + (FEATURES.dealingRoom ? 1 : 0) + (showAnnouncements ? 1 : 0);

  return (
    <section id="beranda" className="relative overflow-hidden scroll-mt-20 border-b border-white/70">
      <div aria-hidden="true" className="beranda-dots pointer-events-none absolute inset-0" />
      <div className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div>
          <DateClock />
          <h1 className="sr-only">Brighton HUB Cibubur</h1>
          <BirthdayReminder today={today} />
          {FEATURES.dealingRoom && (
            <a
              href="#dealing-room"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Pesan Dealing Room
            </a>
          )}
        </div>

        {anniv.isToday && (
          <div
            role="status"
            className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4"
          >
            <Cake className="w-6 h-6 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="text-base font-bold text-slate-950">
                Selamat ulang tahun ke-{anniv.age}, {OFFICE_IDENTITY.name}!
              </p>
              <p className="mt-0.5 text-sm text-slate-700">
                Berdiri sejak 3 Mei 2023. Terima kasih untuk seluruh tim yang sudah tumbuh bersama.
              </p>
            </div>
          </div>
        )}

        {/* Baris 1: info hari ini (sama tinggi). Baris 2: formulir (sama tinggi). */}
        <div
          className={`mt-6 grid gap-4 items-stretch ${cards >= 3 ? 'md:grid-cols-2 lg:grid-cols-3' : cards === 2 ? 'md:grid-cols-2' : ''}`}
        >
          <FloorTimeTodayCard today={today} minutesNow={minutesNow} />
          {FEATURES.dealingRoom && <DealingRoomTodayCard today={today} minutesNow={minutesNow} />}
          <AnnouncementsCard onLoaded={setAnnouncementCount} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-4">
          <ActionCard
            href={OFFICE_IDENTITY.smartMessengerOrderUrl}
            Icon={Send}
            title="Smart Messenger"
            hint="Isi formulir order smart messenger"
          />
          <ActionCard
            href={OFFICE_IDENTITY.mouFormUrl}
            Icon={FilePen}
            title="Pembuatan MoU"
            hint="Isi formulir order pembuatan MoU"
          />
        </div>

        <ClosingShowcase />
      </div>
    </section>
  );
};

/** Kartu tautan formulir: ikon, judul, keterangan, panah — seluruh kartu bisa diklik. */
const ActionCard: React.FC<{ href: string; Icon: LucideIcon; title: string; hint: string }> = ({ href, Icon, title, hint }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="group relative flex flex-col items-start glass-card rounded-[14px] p-3 text-left transition duration-150 hover:-translate-y-0.5 hover:shadow-md hover:ring-2 hover:ring-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 active:translate-y-0 sm:static sm:flex-row sm:items-center sm:gap-4 sm:rounded-2xl sm:p-5"
  >
    <span className="mb-2 grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-slate-950 text-amber-400 sm:mb-0 sm:h-11 sm:w-11 sm:rounded-xl">
      <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
    </span>
    <span className="min-w-0 flex-1 pr-5 sm:pr-0">
      <span className="block text-[14px] leading-[1.25] font-bold text-slate-950 group-hover:text-amber-700 sm:text-base">{title}</span>
      <span className="mt-[2px] block text-[11.5px] leading-[1.35] text-slate-600 sm:mt-0.5 sm:text-sm">{hint}</span>
    </span>
    <ArrowUpRight className="absolute right-2.5 top-3 h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-amber-600 sm:static sm:h-5 sm:w-5" aria-hidden="true" />
  </a>
);
