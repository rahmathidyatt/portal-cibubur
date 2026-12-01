import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, ImagePlus, Loader2, RotateCcw, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { detectFace, prepareModels, segmentPerson } from './ai';
import {
  EXPORT_SIZES,
  GUIDE_CHIN,
  GUIDE_TOP,
  MAX_BYTES,
  TEMPLATE_COLOR,
  TEMPLATE_SIZE,
  maskBounds,
  outputName,
  placeByBody,
  placeByHead,
  rescalePlacement,
  zoomAround,
  type Placement
} from './placement';

/** Sisi terpanjang foto yang diproses AI (cukup tajam untuk 3375 px, tetap ringan di browser). */
const WORK_MAX = 3000;
/** Ukuran kanvas pratinjau (piksel CSS); penempatan disimpan dalam satuan template. */
const PREVIEW = 520;

type Status = 'waiting' | 'working' | 'ready' | 'failed';

interface Job {
  id: string;
  file: File;
  thumb: string;
  status: Status;
  error?: string;
  cutout?: HTMLCanvasElement; // foto tanpa latar
  auto?: Placement; // penempatan otomatis (satuan TEMPLATE_SIZE)
  placement?: Placement;
  faceFound?: boolean;
}

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const btn =
  'inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const primaryBtn = `${btn} bg-slate-950 text-white hover:bg-slate-800`;
const ghostBtn = `${btn} bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-amber-400`;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Foto tidak bisa dibuka.'));
    img.src = url;
  });
}

/** Foto ke kanvas kerja (diperkecil bila terlalu besar). */
function toWorkCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const k = Math.min(1, WORK_MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Hapus latar: alpha foto = mask. */
function applyMask(src: HTMLCanvasElement, mask: Uint8Array): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  const data = ctx.getImageData(0, 0, out.width, out.height);
  for (let i = 0; i < mask.length; i++) data.data[i * 4 + 3] = mask[i];
  ctx.putImageData(data, 0, 0);
  return out;
}

/** Gambar hasil: latar kuning + foto (tanpa garis bantu). */
function renderComposite(ctx: CanvasRenderingContext2D, size: number, cutout: HTMLCanvasElement, p: Placement) {
  ctx.fillStyle = TEMPLATE_COLOR;
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cutout, p.x, p.y, cutout.width * p.scale, cutout.height * p.scale);
}

/** PNG ≤ 5 MB: coba 3375 px dulu, lalu perkecil bertahap. */
async function exportPng(cutout: HTMLCanvasElement, p: Placement): Promise<{ blob: Blob; size: number }> {
  let last: { blob: Blob; size: number } | null = null;
  for (const size of EXPORT_SIZES) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    renderComposite(c.getContext('2d')!, size, cutout, rescalePlacement(p, TEMPLATE_SIZE, size));
    const blob: Blob = await new Promise((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat PNG.'))), 'image/png')
    );
    last = { blob, size };
    if (blob.size <= MAX_BYTES) return last;
  }
  return last!;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

/** Editor satu foto: pratinjau dengan garis bantu, geser & zoom. */
const Editor: React.FC<{ job: Job; onChange: (p: Placement) => void }> = ({ job, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; p: Placement } | null>(null);
  const p = job.placement!;
  const k = PREVIEW / TEMPLATE_SIZE;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !job.cutout) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = c.height = Math.round(PREVIEW * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderComposite(ctx, PREVIEW, job.cutout, rescalePlacement(p, TEMPLATE_SIZE, PREVIEW));
    // Garis bantu (hanya di pratinjau, tidak ikut terunduh).
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.lineWidth = 1;
    for (const g of [GUIDE_TOP, GUIDE_CHIN]) {
      const y = Math.round(g * PREVIEW) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(PREVIEW, y);
      ctx.stroke();
    }
  }, [job.cutout, p]);

  const toTemplate = (e: { clientX: number; clientY: number }) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * TEMPLATE_SIZE, y: ((e.clientY - r.top) / r.height) * TEMPLATE_SIZE };
  };

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { ...toTemplate(e), p };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const now = toTemplate(e);
    const d = drag.current;
    onChange({ ...d.p, x: d.p.x + (now.x - d.x), y: d.p.y + (now.y - d.y) });
  };
  const onUp = () => {
    drag.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    const at = toTemplate(e);
    onChange(zoomAround(p, e.deltaY < 0 ? 1.04 : 1 / 1.04, at.x, at.y));
  };
  const zoom = (f: number) => onChange(zoomAround(p, f, TEMPLATE_SIZE / 2, TEMPLATE_SIZE / 2));
  const nudge = (dx: number, dy: number) => onChange({ ...p, x: p.x + dx / k, y: p.y + dy / k });

  return (
    <div>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Pratinjau foto PA dengan garis bantu"
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 2;
          if (e.key === 'ArrowLeft') nudge(-step, 0);
          else if (e.key === 'ArrowRight') nudge(step, 0);
          else if (e.key === 'ArrowUp') nudge(0, -step);
          else if (e.key === 'ArrowDown') nudge(0, step);
          else return;
          e.preventDefault();
        }}
        className="aspect-square w-full max-w-[520px] touch-none cursor-grab rounded-xl ring-1 ring-slate-200 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-amber-500"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={ghostBtn} onClick={() => zoom(1 / 1.05)} aria-label="Perkecil">
          <ZoomOut className="h-4 w-4" />
        </button>
        <input
          type="range"
          min={10}
          max={300}
          aria-label="Zoom"
          value={Math.round((p.scale / (job.auto?.scale || p.scale)) * 100)}
          onChange={(e) => {
            const target = (Number(e.target.value) / 100) * (job.auto?.scale || p.scale);
            zoom(target / p.scale);
          }}
          className="w-36 accent-amber-500"
        />
        <button type="button" className={ghostBtn} onClick={() => zoom(1.05)} aria-label="Perbesar">
          <ZoomIn className="h-4 w-4" />
        </button>
        <button type="button" className={ghostBtn} onClick={() => job.auto && onChange(job.auto)}>
          <RotateCcw className="h-4 w-4" /> Atur otomatis
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Geser foto dengan mouse/jari, zoom dengan scroll atau tombol. Puncak kepala di garis atas, dagu di garis bawah.
      </p>
    </div>
  );
};

export const FotoPaPage: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loadingModel, setLoadingModel] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const running = useRef(false);
  const jobsRef = useRef<Job[]>([]);
  jobsRef.current = jobs;

  const patch = useCallback((id: string, p: Partial<Job>) => {
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...p } : j)));
  }, []);

  // Proses antrean satu per satu.
  const runQueue = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      setLoadingModel(true);
      setModelError(null);
      try {
        await prepareModels();
      } catch {
        setModelError('Model AI gagal dimuat. Periksa koneksi internet lalu coba lagi.');
        return;
      } finally {
        setLoadingModel(false);
      }
      for (;;) {
        const next = jobsRef.current.find((j) => j.status === 'waiting');
        if (!next) break;
        patch(next.id, { status: 'working' });
        try {
          const img = await loadImage(next.file);
          const work = toWorkCanvas(img);
          URL.revokeObjectURL(img.src);
          const [mask, face] = await Promise.all([segmentPerson(work), detectFace(work)]);
          const cutout = applyMask(work, mask);
          let auto: Placement;
          let faceFound = false;
          if (face) {
            // Puncak kepala = baris teratas mask di atas wajah (rambut ikut terhitung).
            const head = maskBounds(mask, work.width, work.height, 128, Math.round(face.x), Math.round(face.x + face.width));
            const top = head && head.top < face.y ? head.top : face.y - face.height * 0.35;
            auto = placeByHead(top, face.y + face.height, face.x + face.width / 2, TEMPLATE_SIZE);
            faceFound = true;
          } else {
            const b = maskBounds(mask, work.width, work.height);
            if (!b) throw new Error('Orang di foto tidak terdeteksi.');
            auto = placeByBody(b.top, b.left, b.right, TEMPLATE_SIZE);
          }
          patch(next.id, { status: 'ready', cutout, auto, placement: auto, faceFound });
          setSelected((cur) => cur ?? next.id);
        } catch (e) {
          patch(next.id, { status: 'failed', error: e instanceof Error ? e.message : 'Gagal memproses foto.' });
        }
      }
    } finally {
      running.current = false;
    }
  }, [patch]);

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const added: Job[] = [...files]
      .filter((f) => f.type.startsWith('image/'))
      .map((file) => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file, thumb: URL.createObjectURL(file), status: 'waiting' }));
    if (!added.length) return;
    setNotice(null);
    setJobs((list) => [...list, ...added]);
    jobsRef.current = [...jobsRef.current, ...added];
    void runQueue();
  };

  const remove = (id: string) => {
    setJobs((list) => {
      const j = list.find((x) => x.id === id);
      if (j) URL.revokeObjectURL(j.thumb);
      return list.filter((x) => x.id !== id);
    });
    setSelected((cur) => (cur === id ? null : cur));
  };

  const save = async (job: Job) => {
    if (!job.cutout || !job.placement) return;
    setSaving(job.id);
    try {
      const { blob, size } = await exportPng(job.cutout, job.placement);
      download(blob, outputName(job.file.name));
      setNotice(
        size === TEMPLATE_SIZE
          ? `${outputName(job.file.name)} terunduh: ${size}×${size} px, ${mb(blob.size)}.`
          : `${outputName(job.file.name)} terunduh: ${size}×${size} px, ${mb(blob.size)} (diperkecil supaya tidak lebih dari 5 MB).`
      );
    } finally {
      setSaving(null);
    }
  };

  const saveAll = async () => {
    for (const j of jobsRef.current.filter((x) => x.status === 'ready')) {
      await save(j);
      await new Promise((r) => setTimeout(r, 400)); // jeda supaya browser tidak memblokir unduhan beruntun
    }
    setNotice('Semua foto yang siap sudah diunduh.');
  };

  useEffect(() => () => jobsRef.current.forEach((j) => URL.revokeObjectURL(j.thumb)), []);

  const current = jobs.find((j) => j.id === selected && j.status === 'ready') ?? null;
  const readyCount = jobs.filter((j) => j.status === 'ready').length;
  const busy = jobs.some((j) => j.status === 'waiting' || j.status === 'working');

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Operasional</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Foto PA</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hapus latar foto, ganti dengan latar kuning Brighton, lalu rapikan dengan garis bantu. Hasil PNG maksimal 5 MB.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">1. Unggah foto</p>
              <label className="mt-3 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-stone-50 px-4 py-8 text-center text-sm text-slate-600 hover:border-amber-400">
                <ImagePlus className="h-6 w-6 text-amber-600" aria-hidden="true" />
                <span className="font-semibold text-slate-800">Pilih foto (bisa banyak)</span>
                <span className="text-xs">JPG atau PNG. Foto diproses di perangkat ini, tidak dikirim ke server.</span>
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
              </label>
              {loadingModel && (
                <p className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin" /> Menyiapkan model AI… (pemakaian pertama mengunduh ±25 MB)
                </p>
              )}
              {modelError && (
                <div className="mt-3 flex items-start gap-2 text-sm font-semibold text-red-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {modelError}{' '}
                    <button type="button" className="underline cursor-pointer" onClick={() => void runQueue()}>
                      Coba lagi
                    </button>
                  </span>
                </div>
              )}
            </div>

            {jobs.length > 0 && (
              <div className={card}>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-slate-950">2. Daftar foto ({jobs.length})</p>
                  <button type="button" className={primaryBtn} disabled={!readyCount || saving !== null} onClick={() => void saveAll()}>
                    <Download className="h-4 w-4" /> Unduh semua ({readyCount})
                  </button>
                </div>
                <ul className="mt-3 space-y-2">
                  {jobs.map((j) => (
                    <li key={j.id}>
                      <div
                        className={`flex items-center gap-3 rounded-xl p-2 ring-1 transition ${
                          j.id === selected ? 'bg-amber-50 ring-amber-400' : 'bg-white ring-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={j.status !== 'ready'}
                          onClick={() => setSelected(j.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer disabled:cursor-default"
                        >
                          <img src={j.thumb} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900">{j.file.name}</span>
                            <span className="flex items-center gap-1 text-xs text-slate-500">
                              {j.status === 'waiting' && 'Menunggu…'}
                              {j.status === 'working' && (
                                <>
                                  <Loader2 className="h-3 w-3 animate-spin" /> Menghapus latar…
                                </>
                              )}
                              {j.status === 'ready' && (
                                <>
                                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                  {j.faceFound ? 'Siap' : 'Siap · wajah tidak terdeteksi, rapikan manual'}
                                </>
                              )}
                              {j.status === 'failed' && <span className="text-red-700">{j.error}</span>}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(j.id)}
                          aria-label={`Hapus ${j.file.name} dari daftar`}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">3. Rapikan & unduh</p>
              {current ? (
                <div className="mt-3">
                  <Editor job={current} onChange={(p) => patch(current.id, { placement: p })} />
                  <button type="button" className={`${primaryBtn} mt-4`} disabled={saving !== null} onClick={() => void save(current)}>
                    {saving === current.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    Unduh PNG
                  </button>
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-stone-50 px-3 py-10 text-center text-sm text-slate-500">
                  {busy ? 'Foto sedang diproses…' : 'Unggah foto lalu pilih dari daftar untuk merapikan.'}
                </p>
              )}
              {notice && <p className="mt-3 text-sm text-emerald-700">{notice}</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
