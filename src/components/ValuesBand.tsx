import React from 'react';

/** Nilai budaya Brighton (CHASE), dipasang di atas footer semua halaman. */
const VALUES: { letter: string; label: string; color: string }[] = [
  { letter: 'C', label: 'Continuous Improvement', color: 'text-neutral-900' },
  { letter: 'H', label: 'Harmony', color: 'text-neutral-900' },
  { letter: 'A', label: 'Agile', color: 'text-neutral-900' },
  { letter: 'S', label: 'Servanthood', color: 'text-neutral-900' },
  { letter: 'E', label: 'Excellent with Integrity', color: 'text-neutral-900' }
];

export const ValuesBand: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <section
    translate="no"
    aria-label="Nilai Brighton: CHASE"
    className="notranslate relative overflow-hidden bg-yellow-400"
  >
    {/* Di HP isi digeser ke kanan supaya tidak tertutup tombol bulat melayang di kiri bawah. */}
    <div
      className="relative max-w-[1140px] mx-auto pl-[68px] pr-3 py-3 sm:px-6 sm:py-4 flex flex-col-reverse items-center gap-2.5 md:flex-row md:justify-between md:gap-6"
    >
      <ul className="grid w-full grid-cols-5 gap-0.5 md:max-w-[720px] md:gap-4">
        {VALUES.map((v) => (
          <li key={v.letter} className={`flex min-w-0 flex-col items-center text-center ${v.color}`}>
            <span aria-hidden="true" className="font-display text-xl font-extrabold leading-none sm:text-3xl">
              {v.letter}
            </span>
            <span className="mt-1 text-[8.5px] font-bold leading-[1.15] tracking-tight sm:mt-1 sm:text-xs sm:tracking-normal">{v.label}</span>
          </li>
        ))}
      </ul>
      <span className="shrink-0 whitespace-nowrap font-display text-xl font-extrabold tracking-tight text-neutral-900 sm:text-3xl">
        Bright<span className="text-white [text-shadow:0_0_1px_rgba(0,0,0,0.15)]">o</span>n
      </span>
    </div>
    {/* Baris info footer (hak cipta, masuk staf, status kantor) di dalam pita CHASE. */}
    {children && (
      <div className="relative border-t border-black/10">
        <div className="max-w-[1140px] mx-auto pl-[68px] pr-3 py-2.5 sm:px-6 sm:py-2.5">{children}</div>
      </div>
    )}
  </section>
);
