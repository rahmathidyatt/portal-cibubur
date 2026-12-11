import React, { useEffect, useRef, useState } from 'react';
import { ClipboardPaste, Download, ImagePlus, Loader2 } from 'lucide-react';
import { PhoneField } from './PhoneField';
import { AgentLinkFill } from '../flyer/AgentLinkFill';
import { areaOf, dataUrlToImage, type AgentProfile } from '../flyer/agentProfile';
import { type SuratData } from './suratLayout';
import { renderSurat, suratPdf } from './suratRender';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const input =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400';
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

const EMPTY: SuratData = { nama: '', kode: '', jabatan: 'Property Advisor', bisnisUnit: '', telepon: '', teleponTampil: '', tradeArea: '' };

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'agen';

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => {
    throw new Error('Foto tidak bisa dibuka. Gunakan JPG, PNG, atau WEBP.');
  });
  return img;
}

/** Operasional → Surat Layanan: surat perkenalan layanan Brighton siap kirim (PDF A4 & PNG). */
export const SuratLayananPage: React.FC = () => {
  const [data, setData] = useState<SuratData>(EMPTY);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<'pdf' | 'png' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (k: keyof SuratData) => (e: React.ChangeEvent<HTMLInputElement>) => setData((d) => ({ ...d, [k]: e.target.value }));
  const ready = !!(photo && data.nama.trim() && data.jabatan.trim() && data.bisnisUnit.trim() && data.telepon.replace(/\D/g, '').length >= 9 && data.tradeArea.trim());

  /** Isi otomatis dari profil brighton.co.id. */
  const fillFromProfile = async (p: AgentProfile) => {
    setData((d) => ({
      ...d,
      nama: p.name || d.nama,
      kode: p.code || d.kode,
      jabatan: p.position || d.jabatan,
      bisnisUnit: p.officeName || d.bisnisUnit,
      telepon: p.phone || d.telepon,
      teleponTampil: p.phone ? '' : d.teleponTampil,
      tradeArea: areaOf(p.area, ' & ') || d.tradeArea
    }));
    if (p.photo) setPhoto(await dataUrlToImage(p.photo));
  };

  const takePhoto = async (blob: Blob) => {
    setError(null);
    try {
      setPhoto(await blobToImage(blob));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // Tempel foto dengan Ctrl+V / Cmd+V di halaman ini.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) {
        e.preventDefault();
        void takePhoto(f);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const pasteButton = async () => {
    setError(null);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) return void takePhoto(await item.getType(type));
      }
      setError('Belum ada foto yang disalin. Klik kanan foto di website Brighton → Salin gambar, lalu coba lagi.');
    } catch {
      setError('Browser tidak mengizinkan membaca clipboard. Tekan Ctrl+V (atau Cmd+V) di halaman ini untuk menempel foto.');
    }
  };

  // Pratinjau diperbarui setiap isian berubah (sedikit ditunda saat mengetik).
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(async () => {
      try {
        const c = await renderSurat(data, photo);
        if (!alive) return;
        const small = document.createElement('canvas');
        small.width = 900;
        small.height = Math.round((900 * c.height) / c.width);
        small.getContext('2d')!.drawImage(c, 0, 0, small.width, small.height);
        setPreview(small.toDataURL('image/jpeg', 0.85));
      } catch {
        /* pratinjau dicoba lagi saat isian berubah */
      }
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [data, photo]);

  const save = async (kind: 'pdf' | 'png') => {
    setBusy(kind);
    setError(null);
    try {
      const c = await renderSurat(data, photo);
      const base = `surat-layanan-brighton-${slug(data.nama)}`;
      if (kind === 'png') {
        const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat PNG.'))), 'image/png'));
        downloadBlob(blob, `${base}.png`);
      } else downloadBlob(await suratPdf(c), `${base}.pdf`);
    } catch (e) {
      setError((e as Error).message || 'Surat gagal dibuat.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Operasional</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Surat Layanan Brighton</h1>
        <p className="mt-1 text-sm text-slate-600">Isi data agen, surat perkenalan layanan langsung jadi dalam PDF A4 dan PNG.</p>

        <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className={card}>
              <AgentLinkFill onFill={fillFromProfile} />
              <p className="text-sm font-bold text-slate-950">Foto agen</p>
              <div className="mt-3 flex items-center gap-4">
                <div className="grid h-20 w-20 flex-none place-items-center overflow-hidden rounded-full bg-[#FFD200] ring-1 ring-slate-200">
                  {photo ? <img src={photo.src} alt="Foto agen" className="h-full w-full object-cover object-top" /> : <ImagePlus className="h-6 w-6 text-slate-700" />}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={ghostBtn} onClick={() => void pasteButton()}>
                    <ClipboardPaste className="h-4 w-4" /> Tempel foto
                  </button>
                  <button type="button" className={ghostBtn} onClick={() => fileRef.current?.click()}>
                    <ImagePlus className="h-4 w-4" /> Unggah
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    aria-label="Unggah foto agen"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void takePhoto(f);
                    }}
                  />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">Salin foto dari website Brighton, lalu tekan Ctrl+V di halaman ini atau klik Tempel foto.</p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={labelCls}>Nama</span>
                  <input className={input} value={data.nama} onChange={set('nama')} placeholder="mis. Brigita" />
                </label>
                <label className="block">
                  <span className={labelCls}>Kode agen</span>
                  <input className={input} value={data.kode} onChange={set('kode')} placeholder="mis. BRIG" />
                </label>
                <label className="block sm:col-span-2">
                  <span className={labelCls}>Jabatan</span>
                  <input className={input} value={data.jabatan} onChange={set('jabatan')} placeholder="mis. Property Advisor" />
                </label>
                <label className="block sm:col-span-2">
                  <span className={labelCls}>Bisnis unit</span>
                  <input className={input} value={data.bisnisUnit} onChange={set('bisnisUnit')} placeholder="mis. Brighton Universe Nusantara, Indonesia" />
                </label>
                <PhoneField
                  raw={data.telepon}
                  shown={data.teleponTampil}
                  onChange={(telepon, teleponTampil) => setData((d) => ({ ...d, telepon, teleponTampil }))}
                />
                <label className="block">
                  <span className={labelCls}>Trade area</span>
                  <input className={input} value={data.tradeArea} onChange={set('tradeArea')} placeholder="mis. Cibubur & Cileungsi" />
                </label>
              </div>

              {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" className={primaryBtn} disabled={!ready || busy !== null} onClick={() => void save('pdf')}>
                  {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Unduh PDF
                </button>
                <button type="button" className={ghostBtn} disabled={!ready || busy !== null} onClick={() => void save('png')}>
                  {busy === 'png' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Unduh PNG
                </button>
              </div>
              {!ready && <p className="mt-2 text-xs text-slate-500">Lengkapi foto dan semua isian untuk mengunduh.</p>}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">Pratinjau</p>
              <div className="mt-3 grid place-items-center rounded-xl bg-slate-100 p-3">
                {preview ? (
                  <img src={preview} alt="Pratinjau surat layanan" className="w-full max-w-[560px] bg-white shadow-md ring-1 ring-slate-200" />
                ) : (
                  <div className="grid aspect-[1/1.414] w-full max-w-[560px] place-items-center bg-white text-sm text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
