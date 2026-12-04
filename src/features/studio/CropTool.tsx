import React, { useEffect, useRef, useState } from 'react';
import { Crop, Download, RotateCw } from 'lucide-react';
import { cropCanvas, fitRect, moveRect, parseRatio, resizeRect, rotateCanvas, type Corner, type CropRect } from './cropMath';
import { downloadCanvas, slugName } from './studioRender';
import { card, fileToCanvas, ghostBtn, input, label, PhotoButton, primaryBtn } from './StudioShared';

type RatioId = 'bebas' | '1:1' | '4:5' | '9:16' | 'custom';

const RATIOS: { id: RatioId; text: string; value: number | null }[] = [
  { id: 'bebas', text: 'Bebas', value: null },
  { id: '1:1', text: 'Feed 1:1', value: 1 },
  { id: '4:5', text: 'Feed 4:5', value: 4 / 5 },
  { id: '9:16', text: 'Story / Reels 9:16', value: 9 / 16 },
  { id: 'custom', text: 'Custom', value: null }
];

const CORNERS: { id: Corner; cls: string }[] = [
  { id: 'nw', cls: '-left-2 -top-2 cursor-nwse-resize' },
  { id: 'ne', cls: '-right-2 -top-2 cursor-nesw-resize' },
  { id: 'sw', cls: '-left-2 -bottom-2 cursor-nesw-resize' },
  { id: 'se', cls: '-right-2 -bottom-2 cursor-nwse-resize' }
];

/** Edit foto → Crop foto: potong bebas / rasio media sosial / rasio sendiri, putar 90°. */
export const CropTool: React.FC = () => {
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [name, setName] = useState('foto');
  const [ratioId, setRatioId] = useState<RatioId>('bebas');
  const [cw, setCw] = useState('3');
  const [ch, setCh] = useState('2');
  const [rect, setRect] = useState<CropRect | null>(null);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: 'move' | Corner; sx: number; sy: number; scale: number; start: CropRect } | null>(null);

  const ratio = ratioId === 'custom' ? parseRatio(cw, ch) : (RATIOS.find((r) => r.id === ratioId)?.value ?? null);

  // Tampilkan foto (setelah diputar) sebagai gambar.
  useEffect(() => {
    if (!src) return;
    let alive = true;
    let made: string | null = null;
    src.toBlob(
      (b) => {
        if (!b || !alive) return;
        made = URL.createObjectURL(b);
        setUrl(made);
      },
      'image/jpeg',
      0.9
    );
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [src]);

  // Ganti rasio / foto → kotak crop terbesar di tengah.
  useEffect(() => {
    if (src) setRect(fitRect(src.width, src.height, ratio));
  }, [src, ratio]);

  const begin = (mode: 'move' | Corner) => (e: React.PointerEvent<HTMLElement>) => {
    if (!rect || !src || !boxRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, scale: src.width / boxRef.current.clientWidth, start: rect };
  };
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || !src) return;
    const dx = (e.clientX - d.sx) * d.scale;
    const dy = (e.clientY - d.sy) * d.scale;
    setRect(d.mode === 'move' ? moveRect(d.start, dx, dy, src.width, src.height) : resizeRect(d.start, d.mode, dx, dy, ratio, src.width, src.height));
  };
  const end = () => (drag.current = null);

  const pct = (v: number, tot: number) => `${(v / tot) * 100}%`;

  return (
    <div className={card}>
      <div className="flex flex-wrap items-center gap-2">
        <PhotoButton
          text={src ? 'Ganti foto' : 'Unggah foto'}
          primary={!src}
          onFiles={async ([f]) => {
            setError(null);
            try {
              const c = await fileToCanvas(f, 6000);
              setName(slugName(f.name.replace(/\.[^.]+$/, ''), 'foto'));
              setSrc(c);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        />
        {src && (
          <button type="button" className={ghostBtn} onClick={() => setSrc(rotateCanvas(src))}>
            <RotateCw className="h-4 w-4" /> Putar 90°
          </button>
        )}
      </div>
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

      {src && (
        <>
          <fieldset className="mt-5">
            <legend className={label}>Rasio</legend>
            <div className="flex flex-wrap gap-2">
              {RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={ratioId === r.id}
                  onClick={() => setRatioId(r.id)}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-sm font-semibold ${
                    ratioId === r.id ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                  }`}
                >
                  {r.text}
                </button>
              ))}
            </div>
          </fieldset>
          {ratioId === 'custom' && (
            <div className="mt-3 flex items-end gap-2">
              <label className="block w-24">
                <span className={label}>Lebar</span>
                <input className={input} inputMode="decimal" value={cw} onChange={(e) => setCw(e.target.value.replace(/[^\d.,]/g, ''))} />
              </label>
              <span className="pb-2 text-slate-500">:</span>
              <label className="block w-24">
                <span className={label}>Tinggi</span>
                <input className={input} inputMode="decimal" value={ch} onChange={(e) => setCh(e.target.value.replace(/[^\d.,]/g, ''))} />
              </label>
              <span className="pb-2 text-xs text-slate-500">mis. 3 : 2 atau 1080 : 1350</span>
            </div>
          )}

          <div className="mt-4 grid place-items-center rounded-xl bg-slate-900 p-3">
            {url && rect && (
              <div ref={boxRef} className="relative max-w-full touch-none select-none" style={{ width: `min(100%, calc(65vh * ${src.width / src.height}))` }}>
                <img src={url} alt="Foto yang akan di-crop" draggable={false} className="block h-auto w-full" />
                {/* Area di luar crop digelapkan */}
                <div className="pointer-events-none absolute inset-x-0 top-0 bg-slate-950/60" style={{ height: pct(rect.y, src.height) }} />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/60" style={{ height: pct(src.height - rect.y - rect.h, src.height) }} />
                <div
                  className="pointer-events-none absolute left-0 bg-slate-950/60"
                  style={{ top: pct(rect.y, src.height), height: pct(rect.h, src.height), width: pct(rect.x, src.width) }}
                />
                <div
                  className="pointer-events-none absolute right-0 bg-slate-950/60"
                  style={{ top: pct(rect.y, src.height), height: pct(rect.h, src.height), width: pct(src.width - rect.x - rect.w, src.width) }}
                />
                <div
                  role="presentation"
                  className="absolute cursor-move touch-none outline-2 outline-white"
                  style={{
                    left: pct(rect.x, src.width),
                    top: pct(rect.y, src.height),
                    width: pct(rect.w, src.width),
                    height: pct(rect.h, src.height)
                  }}
                  onPointerDown={begin('move')}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={end}
                >
                  {/* Garis bantu sepertiga */}
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }, (_, i) => (
                      <span key={i} className="border border-white/25" />
                    ))}
                  </div>
                  {CORNERS.map((c) => (
                    <span
                      key={c.id}
                      aria-hidden="true"
                      className={`absolute h-4 w-4 touch-none rounded-sm border-2 border-slate-900 bg-amber-400 ${c.cls}`}
                      onPointerDown={begin(c.id)}
                      onPointerMove={move}
                      onPointerUp={end}
                      onPointerCancel={end}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {rect && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="text-sm tabular-nums text-slate-600">
                <Crop className="mr-1 inline h-4 w-4 text-amber-600" aria-hidden="true" />
                Hasil {Math.round(rect.w)} × {Math.round(rect.h)} px
              </span>
              <button type="button" className={`${primaryBtn} sm:ml-auto`} onClick={() => void downloadCanvas(cropCanvas(src, rect), `${name}-crop.jpg`)}>
                <Download className="h-4 w-4" /> Unduh hasil crop
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
