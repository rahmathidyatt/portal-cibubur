import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Download, ImagePlus, Loader2, WandSparkles } from 'lucide-react';
import { AgentLinkFill } from '../flyer/AgentLinkFill';
import { unitOf, type AgentProfile } from '../flyer/agentProfile';
import { stikerFileName, stikerName, stikerPhone, type StikerData } from './stikerDesign';
import { renderStiker } from './stikerRender';
import { PAGE_MM, ratioMismatch, stickerSlots, stikerPdfName } from './stikerLayout';
import { buildStikerPdf } from './stikerPdf';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const input =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

/** Pratinjau lembar F4 (gambar sama dengan isi PDF). */
const SheetPreview: React.FC<{ img: HTMLImageElement }> = ({ img }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const k = 2.4; // piksel per mm
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(PAGE_MM.width * k * dpr);
    c.height = Math.round(PAGE_MM.height * k * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PAGE_MM.width, PAGE_MM.height);
    for (const s of stickerSlots()) {
      if (!s.rotated) ctx.drawImage(img, s.x, s.y, s.width, s.height);
      else {
        ctx.save();
        ctx.translate(s.x + s.width, s.y);
        ctx.rotate(Math.PI / 2); // searah jarum jam
        ctx.drawImage(img, 0, 0, s.height, s.width);
        ctx.restore();
      }
    }
  }, [img]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Pratinjau lembar stiker F4"
      className="w-full max-w-[420px] rounded-lg shadow-md ring-1 ring-slate-200"
      style={{ aspectRatio: `${PAGE_MM.width} / ${PAGE_MM.height}` }}
    />
  );
};

export const StikerNamaPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Stiker dibuat otomatis dari data agen (link profil brighton.co.id), tanpa perlu mengunggah gambar.
  const [data, setData] = useState<StikerData>({ name: '', phone: '', link: '', unit: '' });
  const [making, setMaking] = useState(false);
  const set = (k: keyof StikerData) => (e: React.ChangeEvent<HTMLInputElement>) => setData((d) => ({ ...d, [k]: e.target.value }));

  const make = async (d: StikerData) => {
    if (!d.name.trim() || !d.phone.trim()) {
      setError('Isi nama dan nomor HP agen terlebih dahulu.');
      return;
    }
    setMaking(true);
    setError(null);
    try {
      const canvas = await renderStiker(d);
      const blob: Blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
      choose(new File([blob], stikerFileName(d.name), { type: 'image/png' }));
    } catch {
      setError('Stiker gagal dibuat. Coba lagi.');
    } finally {
      setMaking(false);
    }
  };

  const fillFromProfile = async (p: AgentProfile, link: string) => {
    const next: StikerData = {
      name: stikerName(p.name) || data.name,
      phone: p.phone ? stikerPhone(p.phone) : data.phone,
      link: link || data.link,
      unit: unitOf(p.officeAlias) || data.unit
    };
    setData(next);
    await make(next);
  };

  const choose = (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('File harus berupa gambar (JPG atau PNG).');
      return;
    }
    const url = URL.createObjectURL(f);
    const image = new Image();
    image.onload = () => {
      setFile(f);
      setImg(image);
    };
    image.onerror = () => setError('Gambar tidak bisa dibuka.');
    image.src = url;
  };

  useEffect(() => () => {
    if (img) URL.revokeObjectURL(img.src);
  }, [img]);

  const downloadPdf = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await buildStikerPdf(file);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = stikerPdfName(file.name);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setError('PDF gagal dibuat. Coba gambar lain (JPG atau PNG).');
    } finally {
      setBusy(false);
    }
  };

  const off = img ? ratioMismatch(img.naturalWidth, img.naturalHeight) : false;

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Operasional</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Stiker Nama</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tempel link profil agen, stiker dibuat otomatis lalu disusun menjadi PDF siap cetak: kertas F4, 41 stiker ukuran 55 × 25 mm.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5">
            <div className={`${card} mb-5`}>
              <p className="mb-3 text-sm font-bold text-slate-950">1. Data agen</p>
              <AgentLinkFill onFill={fillFromProfile} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                  Nama di stiker
                  <input className={input} value={data.name} onChange={set('name')} placeholder="mis. SINTA FLORENCE" />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Nomor HP
                  <input className={input} value={data.phone} onChange={set('phone')} inputMode="tel" placeholder="mis. 0897 8216 267" />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Bisnis unit
                  <input className={input} value={data.unit} onChange={set('unit')} placeholder="mis. Champion" />
                </label>
                <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                  Alamat web
                  <input className={input} value={data.link} onChange={set('link')} placeholder="brighton.co.id/namaagen" />
                </label>
              </div>
              <button type="button" className={`${primaryBtn} mt-4 w-full`} disabled={making} onClick={() => void make(data)}>
                {making ? <Loader2 className="h-4 w-4 animate-spin" /> : <WandSparkles className="h-4 w-4" />}
                Buat stiker
              </button>
            </div>
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">2. Stiker &amp; unduh PDF</p>
              <label className="mt-3 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-stone-50 px-4 py-8 text-center text-sm text-slate-600 hover:border-amber-400">
                <ImagePlus className="h-6 w-6 text-amber-600" aria-hidden="true" />
                <span className="font-semibold text-slate-800">{file ? 'Ganti dengan desain sendiri' : 'Atau unggah desain stiker sendiri'}</span>
                <span className="text-xs">JPG atau PNG, bentuk persegi panjang 55 : 25 (misalnya 2576 × 1176 px).</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    choose(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {file && img && (
                <div className="mt-4">
                  <img src={img.src} alt="Desain stiker" className="w-full rounded-lg ring-1 ring-slate-200" />
                  <p className="mt-2 truncate text-xs text-slate-500">
                    {file.name} · {img.naturalWidth} × {img.naturalHeight} px
                  </p>
                  {off && (
                    <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-amber-700">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Perbandingan gambar tidak 55 : 25, jadi stiker akan sedikit tertarik agar pas ukuran.
                    </p>
                  )}
                </div>
              )}
              {error && (
                <p className="mt-3 flex items-start gap-1.5 text-sm font-semibold text-red-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                </p>
              )}
              <button type="button" className={`${primaryBtn} mt-4 w-full`} disabled={!file || busy} onClick={() => void downloadPdf()}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Unduh PDF siap cetak
              </button>
              <p className="mt-2 text-xs text-slate-500">Cetak di kertas F4 dengan skala 100% (ukuran asli), tanpa "fit to page".</p>
            </div>
          </div>
          <div className="lg:col-span-7">
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">3. Pratinjau lembar</p>
              <div className="mt-3 flex justify-center">
                {img ? (
                  <SheetPreview img={img} />
                ) : (
                  <p className="w-full rounded-xl bg-stone-50 px-3 py-16 text-center text-sm text-slate-500">
                    Pratinjau muncul setelah stiker dibuat atau gambar diunggah.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
