import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileUp, Loader2, PenLine, RotateCcw, Share2, Upload, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { downloadBlob } from './studioRender';
import { card, fileToCanvas, ghostBtn, primaryBtn } from './StudioShared';
import {
  buildSignedPdf,
  canvasToPng,
  clampRect,
  openPdf,
  photoToSignature,
  renderPage,
  signedName,
  trimCanvas,
  type PlacedSig,
  type Signature
} from './signPdf';

const MAX_MB = 30;
const MAX_PAGES = 100;
/** Lebar awal tanda tangan: 28% lebar halaman. */
const START_WIDTH = 0.28;

interface PageView {
  url: string;
  /** lebar / tinggi halaman tampil */
  aspect: number;
}

const newId = () => Math.random().toString(36).slice(2, 10);

/** Studio Agen → Tanda tangan PDF. PDF dibaca & ditandatangani di perangkat, tidak diunggah ke server. */
export const SignPdfTool: React.FC = () => {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [pages, setPages] = useState<PageView[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sigs, setSigs] = useState<Signature[]>([]);
  const [placed, setPlaced] = useState<PlacedSig[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [pad, setPad] = useState<{ page: number; u: number; v: number } | null>(null);
  const [confirm, setConfirm] = useState(false);

  // Bersihkan URL gambar halaman saat diganti / keluar.
  useEffect(() => () => pages.forEach((p) => URL.revokeObjectURL(p.url)), [pages]);
  useEffect(() => () => sigs.forEach((s) => URL.revokeObjectURL(s.url)), [sigs]);

  const open = async (f: File) => {
    setError(null);
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return setError('Pilih file berformat PDF.');
    if (f.size > MAX_MB * 1024 * 1024) return setError(`Ukuran PDF maksimal ${MAX_MB} MB.`);
    setBusy('Membuka PDF…');
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await openPdf(bytes);
      if (doc.numPages > MAX_PAGES) {
        await doc.close();
        throw new Error(`PDF maksimal ${MAX_PAGES} halaman.`);
      }
      const width = Math.min(820, (wrapRef.current?.clientWidth ?? 820) - 2);
      const out: PageView[] = [];
      for (let i = 0; i < doc.numPages; i++) {
        setBusy(`Menampilkan halaman ${i + 1}/${doc.numPages}…`);
        const c = await renderPage(doc, i, width);
        const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal menampilkan halaman.'))), 'image/jpeg', 0.9));
        out.push({ url: URL.createObjectURL(blob), aspect: c.width / c.height });
      }
      await doc.close();
      setFile({ name: f.name, bytes });
      setPages(out);
      setPlaced([]);
      setSelected(null);
    } catch (e) {
      setError((e as Error).message || 'PDF gagal dibuka.');
    } finally {
      setBusy(null);
    }
  };

  const onPageClick = (page: number, e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.page) return;
    if (selected) return setSelected(null);
    const r = e.currentTarget.getBoundingClientRect();
    setPad({ page, u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height });
  };

  const placeSig = (sig: Signature) => {
    if (!pad) return;
    const aspect = pages[pad.page].aspect;
    const w = START_WIDTH;
    const h = (w * aspect) / sig.ratio;
    const rect = clampRect({ x: pad.u - w / 2, y: pad.v - h / 2, w, h });
    const id = newId();
    setPlaced((list) => [...list, { id, page: pad.page, sigId: sig.id, ...rect }]);
    setSelected(id);
    setPad(null);
  };

  const addSig = async (canvas: HTMLCanvasElement) => {
    const png = await canvasToPng(canvas);
    const sig: Signature = { id: newId(), png, url: URL.createObjectURL(png), ratio: canvas.width / canvas.height };
    setSigs((list) => [...list, sig]);
    placeSig(sig);
  };

  const save = async (mode: 'download' | 'share') => {
    if (!file) return;
    setBusy('Menyimpan PDF…');
    try {
      const blob = await buildSignedPdf(file.bytes, placed, sigs);
      const name = signedName(file.name);
      if (mode === 'share') {
        const shareFile = new File([blob], name, { type: 'application/pdf' });
        if (navigator.canShare?.({ files: [shareFile] })) {
          try {
            await navigator.share({ files: [shareFile], title: name });
          } catch (e) {
            if ((e as Error).name !== 'AbortError') throw e;
          }
        } else {
          downloadBlob(blob, name);
          toast('Perangkat ini belum bisa membagikan file, jadi PDF diunduh.', 'success');
        }
      } else {
        downloadBlob(blob, name);
        toast('PDF bertanda tangan sudah diunduh.', 'success');
      }
      setConfirm(false);
    } catch (e) {
      setError((e as Error).message || 'PDF gagal disimpan.');
      setConfirm(false);
    } finally {
      setBusy(null);
    }
  };

  const pagesSigned = new Set(placed.map((p) => p.page)).size;

  return (
    <div className={card}>
      <div ref={wrapRef} className="flex flex-wrap items-center gap-2">
        <button type="button" className={file ? ghostBtn : primaryBtn} disabled={busy !== null} onClick={() => fileRef.current?.click()}>
          {busy && !file ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />} {file ? 'Ganti PDF' : 'Unggah PDF'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          aria-label="Unggah PDF"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void open(f);
          }}
        />
        {file && (
          <>
            <span className="min-w-0 truncate text-sm text-slate-600">
              {file.name} · {pages.length} halaman
            </span>
            <button type="button" className={`${primaryBtn} sm:ml-auto`} disabled={!placed.length || busy !== null} onClick={() => setConfirm(true)}>
              <Download className="h-4 w-4" /> Simpan PDF
            </button>
          </>
        )}
      </div>
      {busy && <p className="mt-3 inline-flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> {busy}</p>}
      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}
      {!file && !busy && (
        <p className="mt-3 text-sm text-slate-500">PDF dibuka dan ditandatangani di perangkat Anda, tidak diunggah ke server.</p>
      )}

      {pages.length > 0 && (
        <>
          <p className="mt-4 text-sm text-slate-600">
            Klik bagian halaman tempat tanda tangan. Tanda tangan bisa digeser dan diubah ukurannya dari sudut kanan bawah.
          </p>
          <div className="mt-3 -mx-5 bg-slate-100 px-3 py-4 sm:px-5">
            <div className="mx-auto grid max-w-[820px] gap-4">
              {pages.map((p, i) => (
                <div key={p.url}>
                  <div
                    className="relative cursor-crosshair select-none overflow-hidden bg-white shadow-sm ring-1 ring-slate-200"
                    style={{ aspectRatio: String(p.aspect) }}
                    data-page="1"
                    onClick={(e) => onPageClick(i, e)}
                  >
                    <img src={p.url} alt={`Halaman ${i + 1}`} data-page="1" draggable={false} className="block h-full w-full" />
                    {placed
                      .filter((s) => s.page === i)
                      .map((s) => (
                        <PlacedSignature
                          key={s.id}
                          item={s}
                          sig={sigs.find((x) => x.id === s.sigId)}
                          aspect={p.aspect}
                          selected={selected === s.id}
                          onSelect={() => setSelected(s.id)}
                          onChange={(next) => setPlaced((list) => list.map((x) => (x.id === s.id ? { ...x, ...next } : x)))}
                          onRemove={() => {
                            setPlaced((list) => list.filter((x) => x.id !== s.id));
                            setSelected(null);
                          }}
                        />
                      ))}
                  </div>
                  <p className="mt-1 text-center text-xs text-slate-500">
                    Halaman {i + 1} dari {pages.length}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {pad && <SignatureDialog saved={sigs} onUse={placeSig} onCreate={(c) => void addSig(c)} onClose={() => setPad(null)} />}

      {confirm && (
        <Dialog title="Simpan PDF bertanda tangan?" onClose={() => busy === null && setConfirm(false)}>
          <p className="text-sm text-slate-600">
            {placed.length} tanda tangan di {pagesSigned} halaman akan ditempel permanen ke <b className="text-slate-900">{signedName(file?.name ?? '')}</b>. PDF asli Anda tidak berubah.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={ghostBtn} disabled={busy !== null} onClick={() => setConfirm(false)}>
              Batal
            </button>
            <button type="button" className={ghostBtn} disabled={busy !== null} onClick={() => void save('share')}>
              <Share2 className="h-4 w-4" /> Bagikan
            </button>
            <button type="button" className={primaryBtn} disabled={busy !== null} onClick={() => void save('download')}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Simpan & unduh
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
};

/** Tanda tangan di atas halaman: geser, ubah ukuran (rasio tetap), hapus. */
const PlacedSignature: React.FC<{
  item: PlacedSig;
  sig: Signature | undefined;
  aspect: number;
  selected: boolean;
  onSelect: () => void;
  onChange: (r: { x: number; y: number; w: number; h: number }) => void;
  onRemove: () => void;
}> = ({ item, sig, aspect, selected, onSelect, onChange, onRemove }) => {
  const drag = useRef<{ mode: 'move' | 'resize'; sx: number; sy: number; pw: number; ph: number; start: PlacedSig } | null>(null);

  const begin = (mode: 'move' | 'resize') => (e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect();
    const pageEl = (e.currentTarget as HTMLElement).closest('[data-page]') as HTMLElement;
    const r = pageEl.getBoundingClientRect();
    drag.current = { mode, sx: e.clientX, sy: e.clientY, pw: r.width, ph: r.height, start: item };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || !sig) return;
    const dx = (e.clientX - d.sx) / d.pw;
    const dy = (e.clientY - d.sy) / d.ph;
    if (d.mode === 'move') onChange(clampRect({ ...d.start, x: d.start.x + dx, y: d.start.y + dy }));
    else {
      const w = Math.min(Math.max(0.06, d.start.w + dx), 1 - d.start.x);
      const h = (w * aspect) / sig.ratio;
      if (d.start.y + h <= 1) onChange({ x: d.start.x, y: d.start.y, w, h });
    }
  };
  const end = () => (drag.current = null);

  if (!sig) return null;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Tanda tangan (geser untuk memindahkan)"
      className={`absolute cursor-move touch-none ${selected ? 'outline-2 outline-dashed outline-amber-500' : 'hover:outline-1 hover:outline-dashed hover:outline-slate-400'}`}
      style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, width: `${item.w * 100}%`, height: `${item.h * 100}%` }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={begin('move')}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(e) => {
        if (e.key === 'Delete' || e.key === 'Backspace') onRemove();
      }}
    >
      <img src={sig.url} alt="" draggable={false} className="pointer-events-none block h-full w-full" />
      {selected && (
        <>
          <button
            type="button"
            aria-label="Hapus tanda tangan"
            className="absolute -right-3 -top-3 grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-red-600 text-white shadow"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <span
            aria-hidden="true"
            className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize touch-none rounded-sm border-2 border-white bg-amber-500 shadow"
            onPointerDown={begin('resize')}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
        </>
      )}
    </div>
  );
};

const Dialog: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" onClick={onClose}>
      <div className="w-full max-w-[560px] rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-950">{title}</h2>
          <button type="button" aria-label="Tutup" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

/** Pop-up tanda tangan: gambar langsung atau unggah foto, lalu "Pakai". */
const SignatureDialog: React.FC<{
  saved: Signature[];
  onUse: (s: Signature) => void;
  onCreate: (c: HTMLCanvasElement) => void;
  onClose: () => void;
}> = ({ saved, onUse, onCreate, onClose }) => {
  const [tab, setTab] = useState<'draw' | 'photo'>('draw');
  const [hasInk, setHasInk] = useState(false);
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  const setup = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(c.clientWidth * dpr);
    c.height = Math.round(c.clientHeight * dpr);
    const ctx = c.getContext('2d')!;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#0f172a';
    setHasInk(false);
  }, []);
  useEffect(() => {
    if (tab === 'draw') setup();
  }, [tab, setup]);
  useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current = point(e);
    const ctx = e.currentTarget.getContext('2d')!;
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    setHasInk(true);
  };
  const moveInk = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!last.current) return;
    const p = point(e);
    const ctx = e.currentTarget.getContext('2d')!;
    const mid = { x: (last.current.x + p.x) / 2, y: (last.current.y + p.y) / 2 };
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.quadraticCurveTo(last.current.x, last.current.y, mid.x, mid.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };
  const up = () => (last.current = null);

  const pickDrawn = () => {
    const c = canvasRef.current;
    const t = c && trimCanvas(c);
    if (!t) return setErr('Tanda tangan masih kosong.');
    onCreate(t);
  };
  const pickPhoto = () => {
    const t = photo && trimCanvas(photo, 4);
    if (!t) return setErr('Tanda tangan tidak terbaca di foto. Coba foto dengan kertas putih dan tinta gelap.');
    onCreate(t);
  };

  return (
    <Dialog title="Tanda tangan" onClose={onClose}>
      {saved.length > 0 && (
        <div className="mb-4">
          <p className="mb-1.5 text-xs font-semibold text-slate-600">Pakai tanda tangan sebelumnya</p>
          <div className="flex flex-wrap gap-2">
            {saved.map((s) => (
              <button key={s.id} type="button" onClick={() => onUse(s)} className="h-14 cursor-pointer rounded-lg bg-white px-2 ring-1 ring-slate-200 hover:ring-amber-400">
                <img src={s.url} alt="Tanda tangan tersimpan" className="h-full w-auto max-w-[140px] object-contain" />
              </button>
            ))}
          </div>
        </div>
      )}
      <div role="tablist" aria-label="Cara membuat tanda tangan" className="mb-3 flex gap-2">
        {(
          [
            ['draw', 'Gambar', PenLine],
            ['photo', 'Unggah foto', Upload]
          ] as const
        ).map(([id, text, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id);
              setErr(null);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${
              tab === id ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
            }`}
          >
            <Icon className={`h-4 w-4 ${tab === id ? 'text-amber-400' : 'text-amber-600'}`} /> {text}
          </button>
        ))}
      </div>

      {tab === 'draw' ? (
        <>
          <canvas
            ref={canvasRef}
            aria-label="Area tanda tangan"
            className="block h-[200px] w-full cursor-crosshair touch-none rounded-xl bg-slate-50 ring-1 ring-slate-200"
            onPointerDown={down}
            onPointerMove={moveInk}
            onPointerUp={up}
            onPointerCancel={up}
            onPointerLeave={up}
          />
          <p className="mt-1.5 text-xs text-slate-500">Tanda tangani di dalam kotak dengan jari atau mouse.</p>
        </>
      ) : (
        <>
          <button type="button" className={ghostBtn} onClick={() => photoRef.current?.click()}>
            <Upload className="h-4 w-4" /> {photo ? 'Ganti foto' : 'Pilih foto tanda tangan'}
          </button>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Pilih foto tanda tangan"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setErr(null);
              try {
                const c = photoToSignature(await fileToCanvas(f, 1400));
                setPhoto(c);
                setPhotoUrl(URL.createObjectURL(await canvasToPng(c)));
              } catch {
                setErr('Foto gagal dibuka.');
              }
            }}
          />
          <div className="mt-3 grid h-[180px] place-items-center rounded-xl bg-slate-50 ring-1 ring-slate-200 [background-image:repeating-conic-gradient(#e2e8f0_0_25%,transparent_0_50%)] [background-size:16px_16px]">
            {photoUrl ? (
              <img src={photoUrl} alt="Pratinjau tanda tangan" className="max-h-[160px] max-w-full object-contain" />
            ) : (
              <span className="text-sm text-slate-500">Foto tanda tangan di kertas putih. Latar putih otomatis dibuat transparan.</span>
            )}
          </div>
        </>
      )}

      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {tab === 'draw' && (
          <button type="button" className={`${ghostBtn} sm:mr-auto`} disabled={!hasInk} onClick={setup}>
            <RotateCcw className="h-4 w-4" /> Ulangi
          </button>
        )}
        <button type="button" className={ghostBtn} onClick={onClose}>
          Batal
        </button>
        <button type="button" className={primaryBtn} disabled={tab === 'draw' ? !hasInk : !photo} onClick={tab === 'draw' ? pickDrawn : pickPhoto}>
          <PenLine className="h-4 w-4" /> Pakai tanda tangan
        </button>
      </div>
    </Dialog>
  );
};

