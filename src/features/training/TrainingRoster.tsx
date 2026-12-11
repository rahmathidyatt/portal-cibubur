import React, { useEffect, useMemo, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { SectionHeading } from '../../components/SectionHeading';
import { useLang } from '../../i18n/lang';
import { batchLabel, groupRoster, type RosterEntry, type RosterStatus } from './roster';
import { loadRoster } from './rosterStore';

const STYLE: Record<RosterStatus, string> = {
  terdaftar: 'bg-white/80 text-slate-900 ring-slate-200',
  lulus: 'bg-emerald-50 text-emerald-800 ring-emerald-300',
  'belum-lulus': 'bg-red-50 text-red-700 ring-red-300'
};
const DOT: Record<RosterStatus, string> = { terdaftar: 'bg-amber-400', lulus: 'bg-emerald-500', 'belum-lulus': 'bg-red-500' };
const LABEL: Record<RosterStatus, string> = { terdaftar: 'Terdaftar', lulus: 'Lulus', 'belum-lulus': 'Belum lulus' };

/** Beranda: agen yang didaftarkan ke Training Brighton (dari Rekap Training), per batch. Hanya tampilan. */
export const TrainingRoster: React.FC = () => {
  const { lang } = useLang();
  const [entries, setEntries] = useState<RosterEntry[]>([]);

  useEffect(() => {
    let alive = true;
    loadRoster()
      .then((r) => alive && setEntries(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const groups = useMemo(() => groupRoster(entries), [entries]);
  if (groups.length === 0) return null;
  const used = new Set(entries.map((e) => e.status));

  return (
    <section id="training" className="scroll-mt-20 py-12 sm:py-16 border-b border-white/70">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <SectionHeading title="Pendaftaran Training Brighton" />
        <div className="mt-8 space-y-4">
          {groups.map((g) => (
            <article key={g.batchStart} className="glass-card rounded-2xl p-4 sm:p-5">
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400 text-slate-950">
                    <GraduationCap className="h-5 w-5" />
                  </span>
                  <p translate="no" className="notranslate text-base font-bold text-slate-950">
                    {batchLabel(g.batchStart, g.batchEnd, lang)}
                  </p>
                </div>
                <span translate="no" className="notranslate rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                  {g.people.length} {lang === 'en' ? (g.people.length === 1 ? 'agent' : 'agents') : 'agen'}
                </span>
              </header>
              <ul className="mt-4 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                {g.people.map((p) => (
                  <li
                    key={p.name}
                    title={LABEL[p.status]}
                    className={`flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-bold ring-1 ${STYLE[p.status]}`}
                  >
                    <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT[p.status]}`} />
                    <span translate="no" className="notranslate truncate" title={p.name}>{p.name}</span>
                    <span className="sr-only">· {LABEL[p.status]}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
          {(['terdaftar', 'lulus', 'belum-lulus'] as const)
            .filter((s) => used.has(s))
            .map((s) => (
              <li key={s} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${DOT[s]}`} />
                {LABEL[s]}
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
};
