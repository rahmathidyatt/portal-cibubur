import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAdmin } from '../../hooks/useAdmin';
import { drawBackground, drawFrame, tagTop } from './draw';
import { Office, type Person } from './engine';
import { GROUP_COLOR, MENU_BY_ID } from './menus';
import { T, buildOffice } from './office';
import { loadPrayerTimes } from './prayerStore';
import { listPresence } from './presenceStore';
import { useIsSuperAdmin } from './superAdmin';
import { FALLBACK_PRAYER, formatClock, localDate, localMinutes, phaseAt, type PrayerTimes } from './time';

const POLL_MS = 10_000;

interface ListItem {
  id: string;
  name: string;
  initial: string;
  color: string;
  dark: boolean;
  meta: string;
  where: string;
  off: boolean;
  me: boolean;
}

export const KantorPage: React.FC = () => {
  const { session, auth } = useAdmin();
  const email = session?.email ?? null;
  const superAdmin = useIsSuperAdmin();
  const allowed = superAdmin === true;

  const office = useMemo(() => new Office(buildOffice()), []);
  const m = office.m;
  const PW = m.W * T;
  const PH = m.H * T;
  const pct = (v: number, tot: number) => `${(v / tot) * 100}%`;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const deskRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tagRefs = useRef(new Map<string, HTMLDivElement>());
  const toiletRef = useRef<HTMLDivElement>(null);
  const prayers = useRef(new Map<string, PrayerTimes>());
  const [ids, setIds] = useState<string[]>([]);
  const [list, setList] = useState<ListItem[]>([]);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; title: string; sub: string } | null>(null);

  // Kehadiran: baca tabel setiap 10 detik.
  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    let first = true;
    const poll = async () => {
      try {
        const rows = await listPresence(auth);
        if (!alive) return;
        const now = Date.now();
        office.sync(rows, now, email);
        if (first) {
          office.settle(now);
          first = false;
        }
        setIds([...office.people.keys()]);
        setError(null);
        // Jadwal sholat per kota (sekali per kota per tanggal).
        for (const p of office.people.values()) {
          const key = `${p.city}|${localDate(now, p.tz)}`;
          if (prayers.current.has(key)) continue;
          prayers.current.set(key, FALLBACK_PRAYER);
          void loadPrayerTimes(p.city, localDate(now, p.tz)).then((t) => prayers.current.set(key, t));
        }
      } catch {
        if (alive) setError('Data kehadiran belum bisa dimuat. Dicoba lagi otomatis.');
      }
    };
    office.prayerFor = (city) => {
      const p = [...office.people.values()].find((x) => x.city === city);
      const date = localDate(Date.now(), p?.tz ?? 'WIB');
      return prayers.current.get(`${city}|${date}`) ?? FALLBACK_PRAYER;
    };
    void poll();
    const timer = window.setInterval(() => void poll(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [allowed, auth, email, office]);

  // Animasi: gerak avatar + gambar denah + posisi label.
  useEffect(() => {
    if (!allowed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = PW;
    canvas.height = PH;
    const ctx = canvas.getContext('2d')!;
    const bgLayer = drawBackground(m);
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    office.reducedMotion = media.matches;
    const onMedia = () => (office.reducedMotion = media.matches);
    media.addEventListener?.('change', onMedia);
    let raf = 0;
    let last = performance.now();
    const frame = () => {
      const t = performance.now();
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const now = Date.now();
      office.tick(now, dt);
      drawFrame(ctx, office, bgLayer, now);
      for (const p of office.people.values()) {
        const el = tagRefs.current.get(p.id);
        if (!el) continue;
        if (p.mode === 'off' || p.mode === 'hidden') el.style.display = 'none';
        else {
          el.style.display = '';
          el.style.left = pct(p.px, PW);
          el.style.top = pct(tagTop(p), PH);
        }
      }
      for (const d of m.desks) {
        const el = deskRefs.current[d.idx];
        if (!el || MENU_BY_ID[d.menu].reserved) continue;
        const on = office.deskActive(d.idx);
        if (el.classList.contains('on') !== on) el.classList.toggle('on', on);
      }
      const t2 = toiletRef.current;
      if (t2) {
        const busy = [...office.people.values()].some((p) => p.mode === 'hidden');
        t2.classList.toggle('busy', busy);
        t2.textContent = busy ? 'Toilet · terisi' : 'Toilet';
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      media.removeEventListener?.('change', onMedia);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed, office]);

  // Daftar di bawah denah (diperbarui tiap detik).
  useEffect(() => {
    if (!allowed) return;
    const update = () => {
      const now = Date.now();
      const people = [...office.people.values()];
      const order = (p: Person) => (p.me ? 0 : p.activity === 'offline' ? 2 : 1);
      people.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
      setList(
        people.map((p) => ({
          id: p.id,
          name: p.name,
          initial: p.name.charAt(0).toUpperCase(),
          color: p.look.hijab ?? p.look.shirt,
          dark: (p.look.hijab ?? p.look.shirt).toUpperCase() !== '#F5B800',
          meta: `${p.city !== '-' ? `${p.city} · ` : ''}${formatClock(localMinutes(now, p.tz))} ${p.tz}`,
          where: office.whereText(p, now),
          off: p.activity === 'offline' || p.mode === 'off',
          me: p.me
        }))
      );
      setClosed(people.every((p) => phaseAt(localMinutes(now, p.tz), p.sholat, office.prayerFor(p.city)) === 'tutup'));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [allowed, office]);

  if (superAdmin === null) return <section className="min-h-[60vh] bg-stone-50" aria-busy="true" />;
  if (!allowed) {
    return (
      <section className="min-h-[60vh] bg-stone-50 py-12">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-6">
          <p className="rounded-xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200">Halaman Kantor khusus super admin.</p>
        </div>
      </section>
    );
  }

  const deskTip = (e: React.MouseEvent, deskIdx: number) => {
    const d = m.desks[deskIdx];
    const M = MENU_BY_ID[d.menu];
    const who = [0, 1, 2, 3]
      .map((si) => (office.seatActive(d.idx, si) ? office.people.get(office.seatOcc.get(`${d.idx}:${si}`)!)?.name : null))
      .filter(Boolean);
    setTip({
      x: e.clientX + 14,
      y: e.clientY + 14,
      title: M.full,
      sub: M.group + (M.reserved ? '' : who.length ? ` · ${who.join(' & ')} di sini` : ' · kosong')
    });
  };

  return (
    <section className="min-h-[70vh] bg-stone-50 py-8 sm:py-10">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        {error && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] ring-1 ring-slate-200">
          <h1 className="border-b border-slate-100 px-4 py-3 text-center text-sm font-bold text-slate-950">Ruang kerja</h1>

          <div className="kantor-wrap overflow-hidden bg-[#1b1f2a]">
            <div className="kantor-map relative mx-auto max-w-[1408px]">
              <canvas ref={canvasRef} role="img" aria-label="Denah kantor pixel art" className="kantor-canvas block h-auto w-full" />
              <div className="pointer-events-none absolute inset-0">
                {m.zones.map((z) => (
                  <div key={z.text} className="kantor-zl" style={{ background: GROUP_COLOR[z.group], left: pct(z.x * T + 4, PW), top: pct(z.y * T + 4, PH) }}>
                    {z.text}
                  </div>
                ))}
                {m.rooms.map((r) => (
                  <div
                    key={r.text}
                    ref={r.id === 'toilet' ? toiletRef : undefined}
                    className={`kantor-rl${r.cls ? ` ${r.cls}` : ''}`}
                    style={{ left: pct(r.x * T, PW), top: pct(r.y * T, PH) }}
                  >
                    {r.text}
                  </div>
                ))}
                {m.desks.map((d) => {
                  const M = MENU_BY_ID[d.menu];
                  return (
                    <div
                      key={d.idx}
                      ref={(el) => {
                        deskRefs.current[d.idx] = el;
                      }}
                      className={`kantor-dl${M.reserved ? ' res' : ''}`}
                      style={{ left: pct(d.x * T + 24, PW), top: pct((d.y + 1) * T + 1, PH) }}
                      onMouseEnter={(e) => deskTip(e, d.idx)}
                      onMouseMove={(e) => deskTip(e, d.idx)}
                      onMouseLeave={() => setTip(null)}
                    >
                      {M.short}
                    </div>
                  );
                })}
                {ids.map((id) => {
                  const p = office.people.get(id);
                  if (!p) return null;
                  return (
                    <div
                      key={id}
                      ref={(el) => {
                        if (el) tagRefs.current.set(id, el);
                        else tagRefs.current.delete(id);
                      }}
                      className={`kantor-tag${p.me ? ' me' : ''}`}
                      style={{ display: 'none' }}
                    >
                      {p.name}
                    </div>
                  );
                })}
              </div>
              {closed && (
                <div className="absolute inset-0 grid place-items-center bg-slate-950/55 text-center text-[15px] font-bold text-white">
                  <div>
                    Di luar jam kantor
                    <small className="mt-1 block text-xs font-medium text-slate-300">Ruangan kembali ramai saat jam kerja (08.00–17.00 waktu setempat).</small>
                  </div>
                </div>
              )}
            </div>
          </div>

          {list.length > 0 && (
          <div className="grid gap-2 border-t border-slate-100 px-4 py-3 [grid-template-columns:repeat(auto-fill,minmax(230px,1fr))]">
            {list.map((p) => (
              <div
                key={p.id}
                className={`flex min-w-0 items-center gap-2 rounded-[10px] bg-slate-50 py-1.5 pl-1.5 pr-2.5 text-[12.5px] ring-1 ring-inset ring-slate-100 ${p.off ? 'opacity-45' : ''}`}
              >
                <span
                  className="grid h-6 w-6 flex-none place-items-center rounded-md text-[10px] font-extrabold"
                  style={{ background: p.color, color: p.dark ? '#fff' : '#2a1a08' }}
                >
                  {p.initial}
                </span>
                <span className="min-w-0 leading-tight">
                  <b className="font-bold">{p.name}</b>
                  {p.me && <span className="ml-1 text-[10px] font-bold text-amber-700">(Anda)</span>} <em className="text-[11px] not-italic text-slate-400">{p.meta}</em>
                  <span className="block truncate text-[11.5px] text-slate-500">{p.where}</span>
                </span>
              </div>
            ))}
          </div>
          )}
        </div>
      </div>
      {tip && (
        <div className="pointer-events-none fixed z-50 max-w-[260px] rounded-lg bg-slate-900 px-2.5 py-2 text-xs text-white shadow-xl" style={{ left: tip.x, top: tip.y }}>
          <b>{tip.title}</b>
          <small className="mt-0.5 block text-[11px] text-slate-400">{tip.sub}</small>
        </div>
      )}
    </section>
  );
};
