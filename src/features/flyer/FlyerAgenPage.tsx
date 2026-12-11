import React, { useEffect, useRef, useState } from 'react';
import { ClipboardPaste, Download, ImagePlus, Loader2, QrCode } from 'lucide-react';
import { PhoneField } from '../surat/PhoneField';
import { AgentLinkFill } from './AgentLinkFill';
import { areaOf, dataUrlToImage, unitOf, type AgentProfile } from './agentProfile';
import { FLYERS, flyerFileName, type FlyerData } from './flyerLayouts';
import { canvasToPng, flyerPdf, prepareFlyers, renderFlyer } from './flyerRender';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const input =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400';
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

const EMPTY: FlyerData = {
  nama: '',
  kode: '',
  telepon: '',
  teleponTampil: '',
  unit: '',
  area: '',
  alamat: 'Jl. Canadian Broadway Blok CBB 30-31, Desa Limus Nunggal, Kecamatan Cileungsi, Kabupaten Bogor',
  teleponKantor: '021 3873 9073'
};

type Slot = 'photo' | 'qr';
type Format = 'png' | 'pdf';

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode().catch(() => {
    throw new Error('Gambar tidak bisa dibuka. Gunakan JPG, PNG, atau WEBP.');
  });
  return img;
}

/** Operasional → Flyer Agen: 12 desain flyer terisi otomatis dari data agen. */
export const FlyerAgenPage: React.FC = () => {
  const [data, setData] = useState<FlyerData>(EMPTY);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [qr, setQr] = useState<HTMLImageElement | null>(null);
  const [target, setTarget] = useState<Slot>('photo');
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [selected, setSelected] = useState<Set<number>>(() => new Set(FLYERS.map((f) => f.id)));
  const [format, setFormat] = useState<Format>('png');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ photo, qr, target });
  latest.current = { photo, qr, target };

  const set = (k: keyof FlyerData) => (e: React.ChangeEvent<HTMLInputElement>) => setData((d) => ({ ...d, [k]: e.target.value }));
  const ready = !!(photo && qr && data.nama.trim() && data.unit.trim() && data.telepon.replace(/\D/g, '').length >= 9);

  /** Isi otomatis dari profil brighton.co.id (alamat & telepon kantor tidak diubah). */
  const fillFromProfile = async (p: AgentProfile) => {
    setData((d) => ({
      ...d,
      nama: p.name || d.nama,
      kode: p.code || d.kode,
      telepon: p.phone || d.telepon,
      teleponTampil: p.phone ? '' : d.teleponTampil,
      unit: unitOf(p.officeAlias) || d.unit,
      area: areaOf(p.area) || d.area
    }));
    if (p.photo) setPhoto(await dataUrlToImage(p.photo));
    if (p.qr) setQr(await dataUrlToImage(p.qr));
  };

  const take = async (slot: Slot, blob: Blob) => {
    setError(null);
    try {
      const img = await blobToImage(blob);
      if (slot === 'photo') setPhoto(img);
      else setQr(img);
      setTarget(slot === 'photo' ? 'qr' : 'photo');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // Ctrl+V: masuk ke kotak yang sedang dipilih (foto dulu, lalu barcode).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (!f) return;
      e.preventDefault();
      const { photo: p, qr: q, target: t } = latest.current;
      void take(!p ? 'photo' : !q ? 'qr' : t, f);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const pasteInto = async (slot: Slot) => {
    setError(null);
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) return void (await take(slot, await item.getType(type)));
      }
      setError('Belum ada gambar yang disalin. Klik kanan gambar → Salin gambar, lalu coba lagi.');
    } catch {
      setError('Browser tidak mengizinkan membaca clipboard. Klik kotaknya, lalu tekan Ctrl+V (atau Cmd+V).');
    }
  };

  // Pratinjau semua flyer (ditunda sebentar saat mengetik).
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(async () => {
      try {
        await prepareFlyers();
        const out: Record<number, string> = {};
        for (const f of FLYERS) {
          const c = await renderFlyer(f, data, { photo, qr });
          if (!alive) return;
          const small = document.createElement('canvas');
          small.width = 424;
          small.height = 600;
          small.getContext('2d')!.drawImage(c, 0, 0, small.width, small.height);
          out[f.id] = small.toDataURL('image/jpeg', 0.85);
        }
        if (alive) setThumbs(out);
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [data, photo, qr]);

  const fileOf = async (id: number, fmt: Format) => {
    const c = await renderFlyer(FLYERS[id - 1], data, { photo, qr });
    return { name: flyerFileName(id, data.nama, fmt), blob: fmt === 'png' ? await canvasToPng(c) : await flyerPdf(c) };
  };

  const downloadOne = async (id: number, fmt: Format) => {
    setBusy(`d${id}${fmt}`);
    setError(null);
    try {
      const f = await fileOf(id, fmt);
      downloadBlob(f.blob, f.name);
    } catch (e) {
      setError((e as Error).message || 'Flyer gagal dibuat.');
    } finally {
      setBusy(null);
    }
  };

  const downloadSelected = async () => {
    const ids = FLYERS.map((f) => f.id).filter((id) => selected.has(id));
    if (!ids.length) return;
    setError(null);
    try {
      if (ids.length === 1) return void (await downloadOne(ids[0], format));
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (let i = 0; i < ids.length; i++) {
        setBusy(`Membuat flyer ${i + 1}/${ids.length}…`);
        const f = await fileOf(ids[i], format);
        zip.file(f.name, f.blob);
      }
      setBusy('Menyiapkan ZIP…');
      const slug = data.nama.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agen';
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `flyer-${slug}-${format}.zip`);
    } catch (e) {
      setError((e as Error).message || 'Flyer gagal dibuat.');
    } finally {
      setBusy(null);
    }
  };

  const allOn = selected.size === FLYERS.length;

  const ImageBox: React.FC<{ slot: Slot; img: HTMLImageElement | null; text: string; round?: boolean }> = ({ slot, img, text, round }) => {
    const ref = useRef<HTMLInputElement>(null);
    const active = target === slot;
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => setTarget(slot)}
        onKeyDown={(e) => e.key === 'Enter' && setTarget(slot)}
        className={`rounded-xl p-3 ring-1 transition ${active ? 'bg-amber-50 ring-2 ring-amber-400' : 'bg-white ring-slate-200'}`}
      >
        <p className="text-xs font-semibold text-slate-600">{text}</p>
        <div className={`mt-2 grid h-24 w-24 place-items-center overflow-hidden bg-slate-100 ring-1 ring-slate-200 ${round ? 'rounded-full' : 'rounded-lg'}`}>
          {img ? <img src={img.src} alt={text} className={`h-full w-full ${round ? 'object-cover object-top' : 'object-contain'}`} /> : slot === 'qr' ? <QrCode className="h-7 w-7 text-slate-400" /> : <ImagePlus className="h-7 w-7 text-slate-400" />}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" className={ghostBtn} onClick={(e) => (e.stopPropagation(), void pasteInto(slot))}>
            <ClipboardPaste className="h-4 w-4" /> Tempel
          </button>
          <button type="button" className={ghostBtn} onClick={(e) => (e.stopPropagation(), ref.current?.click())}>
            Unggah
          </button>
          <input
            ref={ref}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label={`Unggah ${text.toLowerCase()}`}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void take(slot, f);
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Operasional</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Flyer Agen</h1>
        <p className="mt-1 text-sm text-slate-600">Isi data agen sekali, 12 desain flyer langsung terisi. Unduh satu per satu atau sekaligus.</p>

        <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className={card}>
              <AgentLinkFill onFill={fillFromProfile} />
              <div className="grid grid-cols-2 gap-3">
                <ImageBox slot="photo" img={photo} text="Foto agen" round />
                <ImageBox slot="qr" img={qr} text="Barcode agen" />
              </div>
              <p className="mt-2 text-xs text-slate-500">Salin gambar, klik kotaknya, lalu tekan Ctrl+V. Gambar pertama masuk ke foto, berikutnya ke barcode.</p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={labelCls}>Nama</span>
                  <input className={input} value={data.nama} onChange={set('nama')} placeholder="mis. Brigita" />
                </label>
                <label className="block">
                  <span className={labelCls}>Kode agen</span>
                  <input className={input} value={data.kode} onChange={set('kode')} placeholder="mis. BRIG" />
                </label>
                <PhoneField raw={data.telepon} shown={data.teleponTampil} onChange={(telepon, teleponTampil) => setData((d) => ({ ...d, telepon, teleponTampil }))} />
                <label className="block">
                  <span className={labelCls}>Bisnis unit</span>
                  <input className={input} value={data.unit} onChange={set('unit')} placeholder="mis. Universe" />
                </label>
                <label className="block">
                  <span className={labelCls}>Kota / area</span>
                  <input className={input} value={data.area} onChange={set('area')} placeholder="mis. Cibubur, Bogor" />
                </label>
                <label className="block sm:col-span-2">
                  <span className={labelCls}>Alamat kantor</span>
                  <input className={input} value={data.alamat} onChange={set('alamat')} />
                </label>
                <label className="block sm:col-span-2">
                  <span className={labelCls}>Telepon kantor</span>
                  <input className={input} inputMode="tel" value={data.teleponKantor} onChange={set('teleponKantor')} />
                </label>
              </div>
              {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}
              {!ready && <p className="mt-3 text-xs text-slate-500">Lengkapi foto, barcode, nama, nomor telepon, dan bisnis unit untuk mengunduh.</p>}
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className={card}>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-amber-500"
                    checked={allOn}
                    onChange={() => setSelected(allOn ? new Set() : new Set(FLYERS.map((f) => f.id)))}
                  />
                  Pilih semua
                </label>
                <span className="text-sm text-slate-500">{selected.size} dipilih</span>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <div role="radiogroup" aria-label="Format unduhan" className="inline-flex rounded-xl bg-slate-100 p-1">
                    {(['png', 'pdf'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        role="radio"
                        aria-checked={format === f}
                        onClick={() => setFormat(f)}
                        className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold ${format === f ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'}`}
                      >
                        {f.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <button type="button" className={primaryBtn} disabled={!ready || !selected.size || busy !== null} onClick={() => void downloadSelected()}>
                    {busy && !busy.startsWith('d') ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    {busy && !busy.startsWith('d') ? busy : selected.size === FLYERS.length ? 'Unduh semua' : 'Unduh yang dipilih'}
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {FLYERS.map((f) => (
                  <div key={f.id} className={`rounded-xl p-2 ring-1 ${selected.has(f.id) ? 'bg-amber-50/60 ring-amber-300' : 'bg-white ring-slate-200'}`}>
                    <label className="flex cursor-pointer items-center gap-2 px-1 pb-2 text-sm font-semibold text-slate-900">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-amber-500"
                        checked={selected.has(f.id)}
                        onChange={() =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (n.has(f.id)) n.delete(f.id);
                            else n.add(f.id);
                            return n;
                          })
                        }
                      />
                      Design {f.id}
                    </label>
                    {thumbs[f.id] ? (
                      <img src={thumbs[f.id]} alt={`Design ${f.id}`} className="w-full rounded-lg ring-1 ring-slate-200" />
                    ) : (
                      <div className="grid aspect-[1414/2000] w-full place-items-center rounded-lg bg-slate-100">
                        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                      </div>
                    )}
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {(['png', 'pdf'] as const).map((fmt) => (
                        <button key={fmt} type="button" className={ghostBtn} disabled={!ready || busy !== null} onClick={() => void downloadOne(f.id, fmt)}>
                          {busy === `d${f.id}${fmt}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {fmt.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
