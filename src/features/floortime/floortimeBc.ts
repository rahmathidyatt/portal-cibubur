import { DAY_NAMES_ID, formatDateId, weekdayOf, type ScheduleData } from './engine';

/**
 * Isi BC grup "Pengingat Floor Time hari ini" dari jadwal bulanan yang terbit.
 * Kosong bila hari itu libur atau tidak ada floor time (BC tidak perlu dikirim).
 */
export function buildFloortimeBc(data: ScheduleData | null | undefined, date: string, greeting: string): string {
  if (!data || data.holidays[date] !== undefined) return '';
  const slots = data.slots.filter((s) => s.date === date).sort((a, b) => a.shiftIndex - b.shiftIndex);
  const blocks = slots
    .map((slot) => ({ slot, people: data.assignments[slot.key] ?? [] }))
    .filter((b) => b.people.length > 0);
  if (blocks.length === 0) return '';
  const day = DAY_NAMES_ID[weekdayOf(date)];
  const dayName = day.charAt(0) + day.slice(1).toLowerCase();
  return [
    `${greeting}, Bapak/Ibu.`,
    '',
    `Berikut jadwal *Floor Time* hari ini, ${dayName}, ${formatDateId(date, true)}:`,
    ...blocks.flatMap(({ slot, people }) => [
      '',
      `*${slot.shiftName} (${slot.timeLabel.replace('-', '–')})*`,
      ...people.map((p, i) => `${i + 1}. ${p.displayName}`)
    ]),
    '',
    'Mohon hadir tepat waktu. Bila berhalangan, segera ajukan tukar jadwal melalui portal. Terima kasih.'
  ].join('\n');
}
