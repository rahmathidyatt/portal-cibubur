import React from 'react';
import { describeWeather, type WeatherNow } from './weather';

/** Angka acak tetap per indeks (agar posisi rintik tidak berubah tiap render). */
const seeded = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const CSS = `
@keyframes wx-fall{from{transform:translateY(-30px)}to{transform:translateY(260px)}}
@keyframes wx-flash{0%,89%,93%,100%{opacity:0}90%,92%{opacity:.55}91%{opacity:.15}}
@keyframes wx-spin{to{transform:rotate(360deg)}}
@keyframes wx-drift{from{transform:translateX(-30vw)}to{transform:translateX(110vw)}}
@media (prefers-reduced-motion:reduce){.wx-anim{animation:none!important}.wx-drop{display:none}}
`;

const Rain: React.FC<{ count: number }> = ({ count }) => (
  <>
    {Array.from({ length: count }, (_, i) => (
      <span
        key={i}
        className="wx-anim wx-drop absolute top-0 w-px rounded-full bg-sky-500/35"
        style={{
          left: `${seeded(i, 1) * 100}%`,
          height: 10 + seeded(i, 2) * 10,
          animation: `wx-fall ${0.7 + seeded(i, 3) * 0.6}s linear ${-seeded(i, 4) * 2}s infinite`
        }}
      />
    ))}
  </>
);

const CloudShape: React.FC<{ top: string; scale: number; duration: number; delay: number }> = ({ top, scale, duration, delay }) => (
  <svg
    viewBox="0 0 120 60"
    aria-hidden="true"
    className="wx-anim absolute left-0 text-slate-300/40"
    style={{ top, width: 140 * scale, animation: `wx-drift ${duration}s linear ${-delay}s infinite` }}
  >
    <path
      fill="currentColor"
      d="M30 52 Q8 52 10 36 Q12 22 28 24 Q32 8 50 8 Q68 8 74 22 Q92 16 100 30 Q114 32 112 44 Q110 54 96 52 Z"
    />
  </svg>
);

/**
 * Efek cuaca di latar area atas beranda (di belakang jam & kartu cuaca):
 * hujan/gerimis = rintik, hujan petir = rintik + kilat, cerah = matahari berputar pelan, berawan = awan bergerak.
 */
export const WeatherBackdrop: React.FC<{ data: WeatherNow | null }> = ({ data }) => {
  if (!data) return null;
  const { icon } = describeWeather(data.code, data.isDay);
  const rainy = icon === 'rain' || icon === 'drizzle' || icon === 'storm';
  const cloudy = icon === 'cloud' || icon === 'sun-cloud' || icon === 'moon-cloud' || icon === 'fog';
  if (!rainy && !cloudy && icon !== 'sun') return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -inset-x-4 -top-6 -bottom-4 -z-10 overflow-hidden sm:-inset-x-6">
      <style>{CSS}</style>
      {icon === 'sun' && (
        <svg viewBox="0 0 200 200" className="wx-anim absolute -right-10 -top-16 h-52 w-52 text-amber-400/25" style={{ animation: 'wx-spin 60s linear infinite' }}>
          <circle cx="100" cy="100" r="40" fill="currentColor" />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x="96" y="18" width="8" height="34" rx="4" fill="currentColor" transform={`rotate(${i * 30} 100 100)`} />
          ))}
        </svg>
      )}
      {(cloudy || icon === 'storm') && (
        <>
          <CloudShape top="2%" scale={1.1} duration={90} delay={10} />
          <CloudShape top="45%" scale={0.7} duration={120} delay={70} />
          {icon !== 'sun-cloud' && icon !== 'moon-cloud' && <CloudShape top="18%" scale={1.4} duration={150} delay={40} />}
        </>
      )}
      {rainy && <Rain count={icon === 'drizzle' ? 24 : 55} />}
      {icon === 'storm' && <div className="wx-anim absolute inset-0 bg-white" style={{ animation: 'wx-flash 7s linear infinite', opacity: 0 }} />}
    </div>
  );
};
