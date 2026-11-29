import { useEffect, useState } from 'react';

/** Bagian beranda yang punya menu di header (urut dari atas). */
const SECTIONS = ['beranda', 'business-manager', 'kontak-staf', 'jam-operasional'];

/**
 * Bagian beranda yang sedang tampil di layar, untuk menyalakan menu header yang sesuai.
 * Bagian dianggap aktif bila bagian atasnya sudah melewati bawah header; di dasar halaman → bagian terakhir.
 * Saat menu diklik, menu tujuan langsung menyala dan tidak berubah selama halaman meluncur ke sana.
 */
export function useActiveSection(enabled: boolean): string {
  const [active, setActive] = useState<string>(() => {
    const hash = window.location.hash.slice(1);
    return SECTIONS.includes(hash) ? hash : 'beranda';
  });

  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    let lockUntil = 0;
    let idle = 0;
    // Kunci pada menu tujuan sampai guliran berhenti (maks. 2 detik).
    const lockTo = (id: string) => {
      setActive(id);
      lockUntil = Date.now() + 2000;
    };
    const initial = window.location.hash.slice(1);
    if (SECTIONS.includes(initial)) lockTo(initial);
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const id = link?.getAttribute('href')?.slice(1) ?? '';
      if (SECTIONS.includes(id)) lockTo(id);
    };
    const update = () => {
      frame = 0;
      if (Date.now() < lockUntil) return;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = 'beranda';
      if (atBottom) current = SECTIONS[SECTIONS.length - 1];
      else {
        for (const id of SECTIONS) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top <= 140) current = id;
        }
      }
      setActive(current);
    };
    const onScroll = () => {
      // Selama terkunci: buka kunci 150 ms setelah guliran berhenti.
      if (Date.now() < lockUntil) {
        window.clearTimeout(idle);
        idle = window.setTimeout(() => {
          lockUntil = 0;
        }, 150);
        return;
      }
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    if (!lockUntil) update();
    document.addEventListener('click', onClick, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.clearTimeout(idle);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [enabled]);

  return enabled ? active : '';
}
