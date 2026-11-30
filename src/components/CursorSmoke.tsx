import React, { useEffect, useRef } from 'react';

type Puff = { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number };

const MAX_PUFFS = 90;
const SPACING = 7; // jarak kursor (px) sebelum asap baru muncul

/**
 * Efek asap kuning tipis yang mengikuti kursor. Hanya untuk perangkat berkursor (laptop/komputer),
 * mati bila pengguna memilih kurangi gerakan. Kanvas tidak bisa diklik (pointer-events: none).
 */
export const CursorSmoke: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fine = window.matchMedia('(pointer: fine)');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || still.matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let puffs: Puff[] = [];
    let frame = 0;
    let lastX = -1;
    let lastY = -1;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
    };

    const draw = (now: number) => {
      frame = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      puffs = puffs.filter((p) => now - p.born < p.life);
      for (const p of puffs) {
        const t = (now - p.born) / p.life; // 0 → 1
        const radius = p.r * (1 + t * 2.4);
        const alpha = 0.24 * (1 - t) * Math.min(1, t * 6);
        const x = p.x + p.vx * t * 40;
        const y = p.y + p.vy * t * 40;
        const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, `rgba(251, 191, 36, ${alpha})`);
        g.addColorStop(0.55, `rgba(253, 186, 116, ${alpha * 0.45})`);
        g.addColorStop(1, 'rgba(253, 230, 138, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      if (puffs.length) frame = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (lastX >= 0 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < SPACING) return;
      lastX = e.clientX;
      lastY = e.clientY;
      puffs.push({
        x: e.clientX,
        y: e.clientY,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -0.3 - Math.random() * 0.5, // asap sedikit naik
        r: 12 + Math.random() * 10,
        born: performance.now(),
        life: 900 + Math.random() * 500
      });
      if (puffs.length > MAX_PUFFS) puffs = puffs.slice(-MAX_PUFFS);
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onLeave = () => {
      lastX = lastY = -1;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[35] h-full w-full mix-blend-multiply"
    />
  );
};
