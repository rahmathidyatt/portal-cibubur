import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  ALargeSmall,
  Baseline,
  Contrast,
  Eye,
  Link,
  Palette,
  PersonStanding,
  RotateCcw,
  X
} from 'lucide-react';
import { A11Y_FEATURES, A11Y_STORAGE_KEY, applyA11yClasses, parseA11y, type A11yFeature } from './a11y';

const ICONS: Record<A11yFeature, React.ComponentType<{ className?: string }>> = {
  motor: PersonStanding,
  dyslexia: Baseline,
  bigtext: ALargeSmall,
  contrast: Contrast,
  mono: Palette,
  links: Link,
  guide: Eye
};

function load(): A11yFeature[] {
  try {
    return parseA11y(window.localStorage.getItem(A11Y_STORAGE_KEY));
  } catch {
    return [];
  }
}

function save(list: A11yFeature[]): void {
  try {
    window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* penyimpanan tidak tersedia: pilihan berlaku sampai halaman ditutup */
  }
}

/** Garis bantu baca: pita tipis yang mengikuti kursor/jari. */
const ReadingGuide: React.FC = () => {
  const [y, setY] = useState<number | null>(null);
  useEffect(() => {
    const onMove = (e: PointerEvent) => setY(e.clientY);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
    };
  }, []);
  if (y === null) return null;
  return (
    <div aria-hidden="true" className="a11y-guide-bar pointer-events-none fixed inset-x-0 z-[60]" style={{ top: y - 18 }} />
  );
};

/**
 * Ikon Aksesibilitas di header + panel 7 fitur. Pilihan disimpan di perangkat.
 * `enabled` = false di area admin: semua efek dilepas dan ikon tidak tampil.
 */
export const AccessibilityMenu: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const [active, setActive] = useState<A11yFeature[]>(load);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const on = (id: A11yFeature) => enabled && active.includes(id);

  // Kelas di <html> hanya berlaku di halaman publik.
  useEffect(() => {
    applyA11yClasses(document.documentElement, enabled ? active : []);
    return () => applyA11yClasses(document.documentElement, []);
  }, [active, enabled]);

  const toggle = useCallback((id: A11yFeature) => {
    setActive((prev) => {
      const next = prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id];
      save(next);
      return next;
    });
  }, []);

  const reset = () => {
    setActive([]);
    save([]);
  };

  // Tutup panel: klik di luar atau Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!enabled) return null;
  const count = active.length;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Aksesibilitas"
        title="Aksesibilitas"
        className={`nav-icon relative ${open || count ? 'nav-pill-on' : ''}`}
      >
        <Accessibility className={`h-4 w-4 ${open || count ? 'text-slate-950' : 'text-amber-600'}`} aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-slate-950 px-1 text-[10px] font-bold text-white">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Aksesibilitas"
          className="fixed right-3 top-[64px] z-50 w-[340px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 sm:absolute sm:right-0 sm:top-[calc(100%+10px)]"
        >
          <div className="flex items-center justify-between bg-slate-950 px-4 py-3 text-white">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Accessibility className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Aksesibilitas
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              className="grid h-7 w-7 place-items-center rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 p-3">
            {A11Y_FEATURES.map(({ id, label, hint }) => {
              const Icon = ICONS[id];
              const isOn = active.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggle(id)}
                  aria-pressed={isOn}
                  title={hint}
                  className={`flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-center text-xs font-semibold ring-1 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                    isOn
                      ? 'bg-amber-400 text-slate-950 ring-amber-500 shadow-[0_6px_16px_-8px_rgba(245,158,11,0.9)]'
                      : 'bg-stone-50 text-slate-700 ring-slate-200 hover:bg-amber-50 hover:ring-amber-300'
                  }`}
                >
                  <Icon className={`h-5 w-5 ${isOn ? 'text-slate-950' : 'text-slate-500'}`} />
                  {label}
                </button>
              );
            })}
          </div>
          <div className="px-3 pb-3">
            <button
              type="button"
              onClick={reset}
              disabled={!count}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 py-2.5 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Semua
            </button>
          </div>
        </div>
      )}
      {on('guide') && <ReadingGuide />}
    </div>
  );
};
