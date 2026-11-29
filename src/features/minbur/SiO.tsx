import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { SIO_POSES, type SiOPose } from './siOPoses';

/** Mode perilaku maskot (sama dengan pratinjau maskot-kucing-referensi.html). */
type Mode = 'walk' | 'look' | 'sit' | 'sleep' | 'wake' | 'attend' | 'drag';

const POSE: Record<Mode, SiOPose> = {
  walk: 'walk',
  look: 'front',
  sit: 'sit',
  sleep: 'sleep',
  wake: 'stretch',
  attend: 'front',
  drag: 'front'
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Jam istirahat 12.00–13.00 menurut jam perangkat pengunjung. */
const isBreak = () => new Date().getHours() === 12;
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Lebar maskot: 80 px di HP, 88 px di layar ≥ 640 px. */
const catWidth = () => (typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches ? 88 : 80);

/** Animasi pose (dari pratinjau), dibatasi pada maskot ini saja. */
const CSS = `
.sio-cat svg{overflow:visible}
.sio-cat .lg{transform-box:fill-box;transform-origin:50% 8%;animation:sio-st .42s ease-in-out infinite alternate}
.sio-cat .lg.b{animation-delay:-.42s}
.sio-cat .tw{transform-box:fill-box;transform-origin:0% 100%;animation:sio-wg 1.1s ease-in-out infinite alternate}
.sio-cat .ts{transform-box:fill-box;transform-origin:100% 50%;animation:sio-wg2 1.6s ease-in-out infinite alternate}
.sio-cat .ey{transform-box:fill-box;transform-origin:center;animation:sio-bl 4.5s infinite}
.sio-cat .br{transform-box:fill-box;transform-origin:50% 100%;animation:sio-bt 2.4s ease-in-out infinite}
.sio-cat .zz{animation:sio-fz 2.4s ease-in-out infinite}.sio-cat .zz.d{animation-delay:1.2s}
.sio-cat .bob{animation:sio-bob .42s ease-in-out infinite alternate}
.sio-cat .str{transform-box:fill-box;transform-origin:50% 100%;animation:sio-sx 1.3s ease-in-out}
@keyframes sio-st{from{transform:rotate(20deg)}to{transform:rotate(-20deg)}}
@keyframes sio-wg{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}
@keyframes sio-wg2{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}
@keyframes sio-bl{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes sio-bt{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.94)}}
@keyframes sio-fz{0%{opacity:0;transform:translateY(4px)}50%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}
@keyframes sio-bob{from{transform:translateY(0)}to{transform:translateY(-1.5px)}}
@keyframes sio-sx{0%{transform:scaleX(.92)}50%{transform:scaleX(1.06)}100%{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){.sio-cat svg *{animation:none!important}}
`;

export interface SiOHandle {
  /** Posisi kiri maskot (px dari tepi kiri layar) dan ukurannya, untuk menaruh chat di atasnya. */
  rect: () => { left: number; width: number; height: number };
  element: () => HTMLButtonElement | null;
}

/**
 * Maskot "Si O" (huruf O logo Brighton): tombol pembuka chat Epigram yang berjalan di bagian bawah layar.
 * Klik = buka/tutup chat; tekan lalu geser = angkat & pindahkan maskot (mis. bila menutupi tombol).
 */
export const SiO: React.FC<{
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  handle: React.Ref<SiOHandle>;
}> = ({ open, onOpen, onClose, handle }) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [mode, setModeState] = useState<Mode>('sit');
  const [dir, setDir] = useState<1 | -1>(1);
  const [lift, setLift] = useState(0);
  const st = useRef({ mode: 'sit' as Mode, until: 0, dir: 1 as 1 | -1, x: 16, open: false, wakeTimer: 0 });
  const drag = useRef<{ id: number; startX: number; startY: number; grab: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  useImperativeHandle(handle, () => ({
    rect: () => {
      const w = catWidth();
      return { left: st.current.x, width: w, height: Math.round((w * 125) / 140) };
    },
    element: () => btnRef.current
  }));

  const setMode = (m: Mode, ms: number) => {
    st.current.mode = m;
    st.current.until = performance.now() + ms;
    setModeState(m);
  };
  const setDirection = (d: 1 | -1) => {
    st.current.dir = d;
    setDir(d);
  };
  const place = () => {
    if (btnRef.current) btnRef.current.style.left = `${Math.round(st.current.x)}px`;
  };
  const pick = () => {
    if (isBreak()) return setMode('sleep', Infinity);
    const r = Math.random();
    if (r < 0.3 && !reduceMotion()) {
      if (Math.random() < 0.4) setDirection(st.current.dir === 1 ? -1 : 1);
      setMode('walk', rnd(2000, 7000));
    } else if (r < 0.5) setMode('look', rnd(2000, 4000));
    else setMode('sit', rnd(5000, 12000));
  };

  // Chat dibuka/ditutup dari luar (tombol Tutup, klik di luar chat): sesuaikan perilaku maskot.
  useEffect(() => {
    st.current.open = open;
    if (open) setMode('attend', Infinity);
    else if (st.current.mode === 'attend') pick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Pengatur perilaku acak + langkah berjalan.
  useEffect(() => {
    pick();
    place();
    const tick = window.setInterval(() => {
      const s = st.current;
      const now = performance.now();
      if (s.open || s.mode === 'wake' || s.mode === 'drag') return;
      if (s.mode === 'sleep' && !isBreak()) pick();
      else if (s.mode !== 'sleep' && isBreak()) pick();
      else if (now > s.until) pick();
    }, 180);
    let raf = 0;
    const step = () => {
      const s = st.current;
      if (s.mode === 'walk') {
        const max = window.innerWidth - catWidth() - 4;
        s.x += s.dir * 0.8;
        if (s.x > max) {
          s.x = max;
          setDirection(-1);
        }
        if (s.x < 4) {
          s.x = 4;
          setDirection(1);
        }
        place();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const onResize = () => {
      st.current.x = Math.min(st.current.x, Math.max(4, window.innerWidth - catWidth() - 4));
      place();
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.clearInterval(tick);
      cancelAnimationFrame(raf);
      window.clearTimeout(st.current.wakeTimer);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onClick = () => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    const s = st.current;
    if (s.open) return onClose();
    if (s.mode === 'wake') return;
    if (s.mode === 'sleep') {
      // Dibangunkan: menggeliat dulu, lalu menghadap kamera dan chat terbuka.
      setMode('wake', 1300);
      s.wakeTimer = window.setTimeout(() => {
        if (st.current.mode === 'wake') onOpen();
      }, 1300);
      return;
    }
    onOpen();
  };

  const pose = POSE[mode];
  const flip = pose !== 'front' && dir === -1;

  return (
    <>
      <style>{CSS}</style>
      <button
        ref={btnRef}
        type="button"
        onClick={onClick}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, grab: e.clientX - st.current.x, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          if (!d.moved) {
            if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 8) return;
            d.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            setMode('drag', Infinity);
          }
          const max = window.innerWidth - catWidth() - 4;
          st.current.x = Math.min(max, Math.max(4, e.clientX - d.grab));
          place();
          setLift(Math.min(0, Math.max(-140, e.clientY - d.startY - 12)));
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d?.moved) return;
          // Diturunkan di tempat baru, lalu kembali bergerak acak (atau tetap menemani chat).
          justDragged.current = true;
          e.currentTarget.releasePointerCapture(e.pointerId);
          setLift(0);
          if (st.current.open) setMode('attend', Infinity);
          else setMode(isBreak() ? 'sleep' : 'sit', isBreak() ? Infinity : rnd(3000, 6000));
        }}
        onPointerCancel={() => {
          drag.current = null;
          setLift(0);
          if (st.current.mode === 'drag') pick();
        }}
        aria-label={open ? 'Tutup chat Epigram' : 'Buka chat Epigram'}
        aria-expanded={open}
        title="Chat Epigram"
        className={`sio-cat fixed bottom-1 z-40 h-[71px] w-[80px] touch-none select-none rounded-lg bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-500 sm:bottom-2 sm:h-[79px] sm:w-[88px] ${
          mode === 'drag' ? 'cursor-grabbing' : 'cursor-pointer'
        } ${open ? 'max-sm:hidden' : ''}`}
        style={{ left: st.current.x, transform: lift ? `translateY(${lift}px)` : undefined }}
      >
        <svg
          viewBox="0 0 140 125"
          aria-hidden="true"
          className="block h-full w-full"
          style={{ transform: flip ? 'scaleX(-1)' : undefined }}
          dangerouslySetInnerHTML={{ __html: SIO_POSES[pose] }}
        />
      </button>
    </>
  );
};
