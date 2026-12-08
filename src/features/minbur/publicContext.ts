/**
 * Data portal PUBLIK tambahan untuk Epigram (Gemini): semua yang tampil di menu Beranda sampai
 * Business Manager. Menu admin yang tidak dipublikasikan sengaja tidak dimasukkan.
 */
import { listAchievements } from '../achievements/achievementStore';
import { sortAchievements } from '../achievements/achievementData';
import { listContacts } from '../../services/contactStore';
import { loadRoster } from '../training/rosterStore';
import { batchLabel, groupRoster } from '../training/roster';
import { loadPropertyPrices } from '../insight/propertyPriceStore';
import { cityTable, latestPeriod, NATIONAL, periodLabel, prevPeriod, seriesOf, growth } from '../insight/propertyPriceData';
import {
  BI_RATE,
  CHECKED_ON,
  DEVELOPER_FUNDING,
  KPR_GROWTH,
  KPR_RATE_SHPR,
  PAYMENT_SCHEME,
  PPN_DTP,
  SALES_BARRIERS,
  SALES_BY_TYPE,
  SALES_TOTAL,
  SHPR_SOURCE
} from '../insight/marketData';
import { getClosingStore } from '../closing/closingStore';
import { computeStats } from '../closing/closingStats';
import { agentUnit, displayName, weekdayOf, type ScheduleData } from '../floortime/engine';

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const pct = (n: number | null) => (n === null ? '-' : `${n > 0 ? '+' : ''}${n.toFixed(2).replace('.', ',')}%`);
const num = (n: number) => n.toFixed(2).replace('.', ',');
const block = (title: string, lines: string[]) => `## ${title}\n${lines.join('\n')}`;
const safe = async <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

/** Menu publik & isinya (untuk pertanyaan "di mana saya bisa …"). */
const MENU_LINES = [
  'Beranda: jam & tanggal, floor time hari ini, pengumuman, order Smart Messenger & MoU, pencapaian kantor, pendaftaran Training Brighton, Tim Inti (staf kantor) & Contact Support, jam & lokasi kantor.',
  'Epigram (alat bantu agen): Edit foto (HD foto, hapus objek & samarkan, crop), Deskripsi listing, Kompres foto, Tanda tangan PDF, dan Tanya Epigram (chat ini).',
  'Floor Time: jadwal floor time 1 bulan penuh (kalender) dan tabel kehadiran bulan lalu per agen. Request pindah/tukar jadwal sementara belum dibuka; hubungi tim operasional.',
  'Insight Properti: Indeks Harga Properti Residensial Bank Indonesia (nasional & 18 kota), pasar rumah baru, BI-Rate & simulasi KPR, insentif PPN DTP rumah, dan data closing Brighton HUB Cibubur.',
  'Business Manager: daftar BM per unit beserta kodenya.'
];

/** Jadwal floor time 1 bulan (ringkas) + kehadiran bulan lalu. */
export function scheduleMonthLines(data: ScheduleData | null): { month: string[]; attendance: string[] } {
  if (!data) return { month: ['Jadwal bulan ini belum diterbitkan.'], attendance: [] };
  const month: string[] = [];
  const dates = [...new Set(data.slots.map((s) => s.date))].filter((d) => Number(d.slice(5, 7)) === data.month).sort();
  for (const d of dates) {
    const holiday = data.holidays[d];
    const head = `${DAYS[weekdayOf(d)]} ${Number(d.slice(8))}`;
    if (holiday !== undefined) {
      month.push(`${head}: libur (${holiday})`);
      continue;
    }
    const parts = data.slots
      .filter((s) => s.date === d)
      .sort((a, b) => a.shiftIndex - b.shiftIndex)
      .map((s) => `${s.shiftName} ${s.timeLabel}: ${(data.assignments[s.key] ?? []).map((e) => e.displayName).join(', ') || '-'}`);
    month.push(`${head}: ${parts.join(' | ')}`);
  }
  const attendance = [...data.agents]
    .filter((a) => a.attendance > 0)
    .sort((a, b) => b.attendance - a.attendance)
    .map((a) => `${displayName(a)}${agentUnit(a) ? ` (${agentUnit(a)})` : ''}: ${a.attendance}`);
  return { month, attendance };
}

export async function buildPublicContext(schedule: ScheduleData | null, lang: 'id' | 'en'): Promise<string> {
  const [achievements, contacts, roster, prices, closings] = await Promise.all([
    safe(listAchievements(), []),
    safe(listContacts(), []),
    safe(loadRoster(), []),
    safe(loadPropertyPrices(), null),
    safe(getClosingStore().list(), [])
  ]);

  const out: string[] = [block('Menu portal (publik)', MENU_LINES)];

  if (achievements.length)
    out.push(block('Pencapaian kantor', sortAchievements(achievements).map((a) => `${a.award} · ${a.title}${a.rank ? ` · peringkat ${a.rank}` : ''} · periode ${a.periodLabel}`)));

  const groups = groupRoster(roster);
  if (groups.length)
    out.push(
      block(
        'Pendaftaran Training Brighton (status: terdaftar / lulus / belum lulus; nilai tidak dibagikan)',
        groups.map((g) => `${batchLabel(g.batchStart, g.batchEnd, lang)}: ${g.people.map((p) => `${p.name} (${p.status})`).join(', ')}`)
      )
    );

  if (contacts.length)
    out.push(
      block(
        'Tim Inti & Contact Support (nomor WhatsApp)',
        contacts.map((c) => (c.kind === 'tim' ? `Tim Inti · ${c.title}: ${c.name}, ${c.phoneDisplay}` : `Contact Support · ${c.title} (${c.scope}): ${c.phoneDisplay}`))
      )
    );

  const sm = scheduleMonthLines(schedule);
  out.push(block('Jadwal floor time 1 bulan', sm.month));
  if (sm.attendance.length) out.push(block('Kehadiran bulan lalu per agen (data kantor)', sm.attendance));

  if (prices) {
    const period = latestPeriod(prices.points);
    const rel = prices.releases.find((r) => r.period === period) ?? prices.releases[0];
    const nat = seriesOf(prices.points, NATIONAL, 'total');
    const natNow = nat.at(-1);
    const types = (['kecil', 'menengah', 'besar'] as const).map((t) => {
      const s = seriesOf(prices.points, NATIONAL, t);
      const now = s.at(-1);
      return `${t}: ${now ? num(now.value) : '-'} (${pct(growth(now?.value, s.find((x) => x.period === prevPeriod(period, 4))?.value))} setahun)`;
    });
    out.push(
      block(`Insight Properti · Indeks Harga Properti Residensial BI (2018 = 100), ${periodLabel(period)}`, [
        'PENTING: ini INDEKS, bukan harga rupiah. 110 berarti harga rata-rata rumah baru 10% di atas 2018. Data harga rata-rata dalam rupiah per kota TIDAK tersedia dari sumber resmi; jangan menebak angka rupiah.',
        'Jakarta, Bogor, Depok, Tangerang, Bekasi masuk wilayah "Jabodebek-Banten".',
        `Nasional: ${natNow ? num(natNow.value) : '-'} (${pct(rel?.ihprYoy ?? null)} setahun). Per tipe: ${types.join('; ')}.`,
        ...cityTable(prices.points, period).map((c) => `${c.region}: ${num(c.value)} (${pct(c.yoy)} setahun, ${pct(c.qtq)} dari triwulan lalu)`),
        `Sumber: ${rel?.sourceUrl ?? SHPR_SOURCE.url}`
      ])
    );
  }

  out.push(
    block(`Insight Properti · Pasar rumah baru (${SHPR_SOURCE.label})`, [
      `Penjualan rumah baru: ${pct(SALES_TOTAL.q3)} setahun (Tw II: ${pct(SALES_TOTAL.q2)}). Per tipe Tw III: ${SALES_BY_TYPE.map((r) => `${r.type} ${pct(r.q3)}`).join(', ')}.`,
      `Cara bayar: ${PAYMENT_SCHEME.map((p) => `${p.label} ${num(p.share)}%`).join(', ')}.`,
      `Penghambat penjualan: ${SALES_BARRIERS.map((p) => `${p.label} ${num(p.share)}%`).join(', ')}.`,
      `Sumber dana pengembang: ${DEVELOPER_FUNDING.map((p) => `${p.label} ${num(p.share)}%`).join(', ')}.`,
      `Nilai KPR tumbuh ${pct(KPR_GROWTH.yoyQ3)} setahun. Suku bunga KPR menurut survei BI relatif stabil dibanding Tw II 2026: ${num(KPR_RATE_SHPR)}%.`,
      `BI-Rate: ${num(BI_RATE.value)}% (naik dari ${num(BI_RATE.previous)}%, ${BI_RATE.decidedAt}).`,
      `Insentif PPN DTP rumah (${PPN_DTP.regulation}, ${PPN_DTP.period}): ${PPN_DTP.rules.join(' ')} Tarif efektif PPN rumah 11%. ${PPN_DTP.note2027}`,
      `Data dicek terakhir ${CHECKED_ON}.`
    ])
  );

  if (closings.length) {
    const st = computeStats(closings, '', 5);
    const first = closings.reduce((m, c) => (c.date < m ? c.date : m), closings[0].date);
    out.push(
      block(`Closing Brighton HUB Cibubur (dicatat di portal sejak ${first})`, [
        `Total ${st.total} transaksi: ${Object.entries(st.byType).map(([t, n]) => `${t} ${n}`).join(', ')}.`,
        `Lokasi tersering: ${st.byLocation.map((r) => `${r.label} (${r.count})`).join(', ')}.`,
        `Unit paling aktif: ${st.byUnit.map((r) => `${r.label} (${r.count})`).join(', ')}.`
      ])
    );
  }
  return out.join('\n\n');
}
