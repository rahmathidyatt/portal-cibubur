import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  Download,
  FilePlus2,
  FileText,
  FileUp,
  Loader2,
  Minus,
  Plus,
  Replace,
  RotateCw,
  Trash2,
  Type,
  Undo2
} from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { downloadBlob } from './studioRender';
import { card, ghostBtn, input, label, primaryBtn } from './StudioShared';
import {
  editRuns,
  editedDocxName,
  openDocx,
  replaceInRuns,
  runsOf,
  saveDocx,
  writeParagraph,
  type DocxDoc,
  type DocxParagraph
} from './docxEdit';
import {
  buildEditedPdf,
  editedPdfName,
  loadSource,
  rgbCss,
  sampleColors,
  type OutPage,
  type SourcePdf,
  type TextEdit,
  type TextLine
} from './pdfEdit';

const MAX_MB = 30;
const MAX_PAGES = 80;
const newId = () => Math.random().toString(36).slice(2, 10);

/** Epigram → Edit dokumen (khusus admin). PDF & Word diolah di perangkat, tidak diunggah ke server. */
export const DocEditTool: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<'pdf' | 'docx' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [docx, setDocx] = useState<{ name: string; doc: DocxDoc } | null>(null);
  const [pdf, setPdf] = useState<{ name: string; sources: SourcePdf[]; pages: OutPage[] } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const reset = () => {
    pdf?.pages.forEach((p) => URL.revokeObjectURL(p.url));
    setKind(null);
    setDocx(null);
    setPdf(null);
    setError(null);
  };

  const open = async (f: File) => {
    setError(null);
    if (f.size > MAX_MB * 1024 * 1024) return setError(`Ukuran file maksimal ${MAX_MB} MB.`);
    if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|gif|bmp)$/i.test(f.name))
      return setError('Dokumen berbentuk gambar tidak bisa diedit di sini. Gunakan file PDF atau Word (.docx).');
    if (/\.doc$/i.test(f.name)) return setError('Format .doc lama belum didukung. Simpan ulang di Word sebagai .docx lalu unggah lagi.');
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    const isDocx = /\.docx$/i.test(f.name);
    if (!isPdf && !isDocx) return setError('Pilih file PDF atau Word (.docx).');
    reset();
    setBusy('Membuka dokumen…');
    try {
      if (isDocx) {
        setDocx({ name: f.name, doc: await openDocx(await f.arrayBuffer()) });
        setKind('docx');
      } else {
        const src: SourcePdf = { id: newId(), name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
        const width = Math.min(820, (wrapRef.current?.clientWidth ?? 820) - 2);
        const pages = await loadSource(src, width, setBusy);
        if (pages.length > MAX_PAGES) throw new Error(`PDF maksimal ${MAX_PAGES} halaman.`);
        setPdf({ name: f.name, sources: [src], pages });
        setKind('pdf');
      }
    } catch (e) {
      setError((e as Error).message || 'Dokumen gagal dibuka.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div ref={wrapRef} data-admin-area className="space-y-4">
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-slate-950">Edit dokumen</p>
            <p className="mt-0.5 text-xs text-slate-500">
              PDF: ubah/tambah teks, hapus, putar, urutkan & gabung halaman. Word (.docx): ubah teks per paragraf & cari-ganti, format asli tetap. Diproses di perangkat ini, tidak diunggah.
            </p>
          </div>
          <div className="flex gap-2">
            {kind && (
              <button type="button" onClick={reset} className={ghostBtn}>
                <Undo2 className="h-4 w-4" /> Tutup
              </button>
            )}
            <button type="button" onClick={() => fileRef.current?.click()} className={primaryBtn} disabled={Boolean(busy)}>
              <FileUp className="h-4 w-4" /> {kind ? 'Buka dokumen lain' : 'Pilih PDF / Word'}
            </button>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          aria-label="Pilih dokumen"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void open(f);
          }}
        />
        {busy && (
          <p className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-amber-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> {busy}
          </p>
        )}
        {error && <p className="mt-3 text-xs font-semibold text-red-700">{error}</p>}
      </div>

      {kind === 'docx' && docx && <DocxEditor name={docx.name} doc={docx.doc} />}
      {kind === 'pdf' && pdf && (
        <PdfEditor
          name={pdf.name}
          sources={pdf.sources}
          pages={pdf.pages}
          width={Math.min(820, (wrapRef.current?.clientWidth ?? 820) - 2)}
          onChange={(sources, pages) => setPdf({ ...pdf, sources, pages })}
        />
      )}
    </div>
  );
};

// ======================= Word =======================

const WHERE_LABEL: Record<DocxParagraph['where'], string> = { isi: '', tabel: 'Tabel', header: 'Header', footer: 'Footer' };

const DocxEditor: React.FC<{ name: string; doc: DocxDoc }> = ({ name, doc }) => {
  const toast = useToast();
  const [texts, setTexts] = useState<Record<string, string>>(() => Object.fromEntries(doc.paragraphs.map((p) => [p.id, p.text])));
  const [find, setFind] = useState('');
  const [repl, setRepl] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [busy, setBusy] = useState(false);
  const changed = doc.paragraphs.filter((p) => texts[p.id] !== p.text).length;

  const replaceAll = () => {
    if (!find) return;
    let total = 0;
    const next = { ...texts };
    for (const p of doc.paragraphs) {
      // Terapkan dulu edit manual paragraf ini, lalu cari-ganti di atasnya.
      const runs = editRuns(runsOf(p), next[p.id]);
      const r = replaceInRuns(runs, find, repl, matchCase);
      if (r.count) {
        writeParagraph(p, r.runs);
        next[p.id] = p.text;
        total += r.count;
      }
    }
    setTexts(next);
    toast(total ? `${total} teks diganti.` : 'Teks tidak ditemukan.', total ? 'success' : 'error');
  };

  const save = async () => {
    setBusy(true);
    try {
      for (const p of doc.paragraphs) if (texts[p.id] !== p.text) writeParagraph(p, editRuns(runsOf(p), texts[p.id]));
      downloadBlob(await saveDocx(doc), editedDocxName(name));
      toast('Dokumen Word sudah diunduh.', 'success');
    } catch (e) {
      toast((e as Error).message || 'Dokumen gagal disimpan.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={card}>
        <p className="text-sm font-bold text-slate-950">Cari & ganti</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className={label} htmlFor="docx-find">Cari</label>
            <input id="docx-find" className={input} value={find} onChange={(e) => setFind(e.target.value)} placeholder="mis. 12 Desember 2026" />
          </div>
          <div>
            <label className={label} htmlFor="docx-repl">Ganti dengan</label>
            <input id="docx-repl" className={input} value={repl} onChange={(e) => setRepl(e.target.value)} placeholder="mis. 19 Desember 2026" />
          </div>
          <div className="flex items-end gap-3">
            <label className="mb-2 inline-flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} /> Huruf besar/kecil sama
            </label>
            <button type="button" onClick={replaceAll} disabled={!find} className={ghostBtn}>
              <Replace className="h-4 w-4" /> Ganti semua
            </button>
          </div>
        </div>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2 text-sm font-bold text-slate-950">
            <FileText className="h-4 w-4 text-amber-600" /> {name}
          </p>
          <button type="button" onClick={save} disabled={busy} className={primaryBtn}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Simpan Word{changed ? ` (${changed} diubah)` : ''}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">Ubah teks langsung di kotaknya. Font, ukuran, tebal-miring, tabel, gambar, header/footer tetap seperti aslinya.</p>
        <div className="mt-4 space-y-2">
          {doc.paragraphs.map((p) => {
            const dirty = texts[p.id] !== p.text;
            return (
              <div key={p.id} className="flex items-start gap-2">
                {WHERE_LABEL[p.where] ? (
                  <span className="mt-2 w-14 shrink-0 text-[10px] font-bold uppercase tracking-wide text-slate-400">{WHERE_LABEL[p.where]}</span>
                ) : (
                  <span className="w-14 shrink-0" />
                )}
                <textarea
                  aria-label="Teks paragraf"
                  rows={Math.min(6, Math.max(1, Math.ceil(texts[p.id].length / 90)))}
                  value={texts[p.id]}
                  onChange={(e) => setTexts((t) => ({ ...t, [p.id]: e.target.value.replace(/\n/g, ' ') }))}
                  style={{ fontSize: p.size ? `${Math.min(20, Math.max(12, p.size + 2))}px` : undefined }}
                  className={`w-full resize-y rounded-lg border px-3 py-1.5 leading-snug text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                    p.bold || p.heading ? 'font-bold' : ''
                  } ${dirty ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-white'}`}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ======================= PDF =======================

const PdfEditor: React.FC<{
  name: string;
  sources: SourcePdf[];
  pages: OutPage[];
  width: number;
  onChange: (sources: SourcePdf[], pages: OutPage[]) => void;
}> = ({ name, sources, pages, width, onChange }) => {
  const toast = useToast();
  const addRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'ubah' | 'tambah'>('ubah');
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const editCount = useMemo(() => pages.reduce((n, p) => n + p.edits.length, 0), [pages]);
  const scanned = pages.length > 0 && pages.every((p) => p.lines.length === 0);

  const update = (key: string, fn: (p: OutPage) => OutPage) => onChange(sources, pages.map((p) => (p.key === key ? fn(p) : p)));
  const updateEdit = (key: string, id: string, patch: Partial<TextEdit>) =>
    update(key, (p) => ({ ...p, edits: p.edits.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

  const editLine = (p: OutPage, line: TextLine) => {
    const existing = p.edits.find((e) => e.cover && Math.abs(e.cover.x - (line.x - 0.002)) < 0.001 && Math.abs(e.cover.y - (line.y - 0.002)) < 0.001);
    if (existing) return setSelected(existing.id);
    const cover = { x: line.x - 0.002, y: line.y - 0.002, w: line.w + 0.004, h: line.h + 0.004 };
    const { bg, fg } = sampleColors(p.canvas, cover);
    const id = newId();
    update(p.key, (pg) => ({
      ...pg,
      edits: [...pg.edits, { id, x: line.x, y: line.y, w: line.w, h: line.h, text: line.text, size: line.size, color: fg, bold: false, cover: { ...cover, color: bg } }]
    }));
    setSelected(id);
  };

  const addText = (p: OutPage, e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const r = e.currentTarget.getBoundingClientRect();
    const size = 0.016;
    const id = newId();
    update(p.key, (pg) => ({
      ...pg,
      edits: [
        ...pg.edits,
        { id, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height - size * 0.6, w: 0.3, h: size * 1.3, text: '', size, color: [0, 0, 0], bold: false, cover: null }
      ]
    }));
    setSelected(id);
  };

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= pages.length) return;
    const next = [...pages];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(sources, next);
  };

  const rotate = (p: OutPage) => {
    if (p.edits.length) return toast('Halaman ini sudah ada perubahan teks. Putar halaman sebelum mengubah teks.', 'error');
    update(p.key, (pg) => ({ ...pg, rotate: (pg.rotate + 90) % 360 }));
  };

  const remove = (p: OutPage) => {
    if (pages.length === 1) return toast('PDF minimal 1 halaman.', 'error');
    URL.revokeObjectURL(p.url);
    onChange(sources, pages.filter((x) => x.key !== p.key));
  };

  const merge = async (f: File) => {
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return toast('Pilih file PDF.', 'error');
    setBusy('Menambah PDF…');
    try {
      const src: SourcePdf = { id: newId(), name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
      const more = await loadSource(src, width, setBusy);
      if (pages.length + more.length > MAX_PAGES) throw new Error(`Total maksimal ${MAX_PAGES} halaman.`);
      onChange([...sources, src], [...pages, ...more]);
      toast(`${more.length} halaman dari ${f.name} ditambahkan di akhir.`, 'success');
    } catch (e) {
      toast((e as Error).message || 'PDF gagal ditambahkan.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('Menyimpan PDF…');
    try {
      const used = sources.filter((s) => pages.some((p) => p.src === s.id));
      downloadBlob(await buildEditedPdf(used, pages), editedPdfName(name));
      toast('PDF sudah diunduh.', 'success');
    } catch (e) {
      toast((e as Error).message || 'PDF gagal disimpan.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${card} sticky top-16 z-20`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Mode edit PDF" className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                ['ubah', 'Ubah teks', Type],
                ['tambah', 'Tambah teks', Plus]
              ] as const
            ).map(([id, text, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${mode === id ? 'bg-amber-400 text-slate-950' : 'text-slate-600'}`}
              >
                <Icon className="h-3.5 w-3.5" /> {text}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => addRef.current?.click()} className={ghostBtn} disabled={Boolean(busy)}>
              <FilePlus2 className="h-4 w-4" /> Gabung PDF
            </button>
            <button type="button" onClick={save} className={primaryBtn} disabled={Boolean(busy)}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Simpan PDF
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {busy ??
            (mode === 'ubah'
              ? 'Klik teks di halaman untuk mengubahnya; teks lama ditutup dengan warna latar yang sama.'
              : 'Klik di halaman untuk menambah teks baru.') + ` ${pages.length} halaman · ${editCount} perubahan teks.`}
        </p>
        {scanned && mode === 'ubah' && (
          <p className="mt-1 text-xs font-semibold text-amber-700">PDF ini berupa gambar (hasil scan), jadi teksnya tidak bisa diubah. Tambah teks & atur halaman tetap bisa.</p>
        )}
        <input
          ref={addRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          aria-label="Gabung PDF"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void merge(f);
          }}
        />
      </div>

      {pages.map((p, i) => {
        const turned = p.rotate % 180 !== 0;
        return (
          <div key={p.key} className={card}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-700">
                Halaman {i + 1}
                {sources.length > 1 && <span className="font-normal text-slate-400"> · {sources.find((s) => s.id === p.src)?.name}</span>}
              </p>
              <div className="flex items-center gap-1">
                <IconBtn label="Naikkan" onClick={() => move(i, -1)} disabled={i === 0}>
                  <ArrowUp className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Turunkan" onClick={() => move(i, 1)} disabled={i === pages.length - 1}>
                  <ArrowDown className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Putar 90°" onClick={() => rotate(p)}>
                  <RotateCw className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Hapus halaman" onClick={() => remove(p)} danger>
                  <Trash2 className="h-4 w-4" />
                </IconBtn>
              </div>
            </div>

            {p.rotate ? (
              <div className="grid place-items-center overflow-hidden rounded-lg bg-slate-100" style={{ aspectRatio: turned ? 1 / p.aspect : p.aspect }}>
                <img
                  src={p.url}
                  alt={`Halaman ${i + 1}`}
                  style={{ transform: `rotate(${p.rotate}deg)`, width: turned ? `${p.aspect * 100}%` : '100%' }}
                  className="max-w-none shadow"
                />
              </div>
            ) : (
              <div
                className={`relative mx-auto select-none overflow-hidden shadow ring-1 ring-slate-200 ${mode === 'tambah' ? 'cursor-text' : ''}`}
                style={{ aspectRatio: p.aspect, backgroundImage: `url(${p.url})`, backgroundSize: '100% 100%' }}
                onClick={(e) => (mode === 'tambah' ? addText(p, e) : e.target === e.currentTarget && setSelected(null))}
              >
                {mode === 'ubah' &&
                  p.lines.map((l, li) => (
                    <button
                      key={li}
                      type="button"
                      title="Ubah teks ini"
                      aria-label={`Ubah teks: ${l.text}`}
                      onClick={() => editLine(p, l)}
                      className="absolute rounded-sm outline-none hover:bg-amber-300/30 hover:ring-1 hover:ring-amber-500 focus-visible:ring-2 focus-visible:ring-amber-500 cursor-text"
                      style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%`, width: `${l.w * 100}%`, height: `${l.h * 100}%` }}
                    />
                  ))}
                {p.edits.map((e) => (
                  <EditBox
                    key={e.id}
                    edit={e}
                    selected={selected === e.id}
                    onSelect={() => setSelected(e.id)}
                    onChange={(patch) => updateEdit(p.key, e.id, patch)}
                    onRemove={() => {
                      update(p.key, (pg) => ({ ...pg, edits: pg.edits.filter((x) => x.id !== e.id) }));
                      setSelected(null);
                    }}
                  />
                ))}
              </div>
            )}
            {p.rotate !== 0 && <p className="mt-2 text-[11px] text-slate-500">Halaman diputar {p.rotate}°. Teks di halaman yang diputar tidak bisa diubah.</p>}
          </div>
        );
      })}
    </div>
  );
};

const IconBtn: React.FC<{ label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }> = ({
  label: text,
  onClick,
  disabled,
  danger,
  children
}) => (
  <button
    type="button"
    title={text}
    aria-label={text}
    onClick={onClick}
    disabled={disabled}
    className={`grid h-8 w-8 place-items-center rounded-lg ring-1 ring-slate-200 disabled:opacity-30 cursor-pointer ${
      danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-600 hover:bg-slate-100'
    }`}
  >
    {children}
  </button>
);

/** Kotak teks di atas halaman: tutup warna latar (bila ubah teks) + input teks dengan ukuran & warna asli. */
const EditBox: React.FC<{
  edit: TextEdit;
  selected: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<TextEdit>) => void;
  onRemove: () => void;
}> = ({ edit: e, selected, onSelect, onChange, onRemove }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pageH, setPageH] = useState(0);
  useEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const ro = new ResizeObserver(() => setPageH(parent.clientHeight));
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);
  const fontPx = e.size * pageH;

  return (
    <>
      {e.cover && (
        <div
          aria-hidden="true"
          className="absolute"
          style={{ left: `${e.cover.x * 100}%`, top: `${e.cover.y * 100}%`, width: `${e.cover.w * 100}%`, height: `${e.cover.h * 100}%`, background: rgbCss(e.cover.color) }}
        />
      )}
      <div
        ref={ref}
        className={`absolute ${selected ? 'z-10 ring-2 ring-amber-500' : 'ring-1 ring-amber-400/60'}`}
        style={{ left: `${e.x * 100}%`, top: `${e.y * 100}%`, minWidth: `${Math.max(e.w, 0.08) * 100}%`, height: `${e.size * 1.3 * 100}%` }}
        onClick={(ev) => {
          ev.stopPropagation();
          onSelect();
        }}
      >
        <input
          aria-label="Teks"
          autoFocus={selected}
          value={e.text}
          onFocus={onSelect}
          onChange={(ev) => onChange({ text: ev.target.value })}
          placeholder="Ketik teks…"
          className="h-full bg-transparent p-0 outline-none"
          style={{
            width: `${Math.max(5, e.text.length * 0.62 + 1.5)}em`,
            fontFamily: 'Helvetica, Arial, sans-serif',
            fontSize: `${fontPx}px`,
            lineHeight: 1.1,
            fontWeight: e.bold ? 700 : 400,
            color: rgbCss(e.color)
          }}
        />
        {selected && (
          <div className="absolute left-0 top-full mt-1 flex items-center gap-1 rounded-lg bg-slate-950 p-1 text-white shadow-lg">
            <button type="button" title="Perkecil" aria-label="Perkecil" onClick={() => onChange({ size: Math.max(0.006, e.size * 0.9) })} className="grid h-7 w-7 place-items-center rounded hover:bg-white/15 cursor-pointer">
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button type="button" title="Perbesar" aria-label="Perbesar" onClick={() => onChange({ size: Math.min(0.12, e.size * 1.1) })} className="grid h-7 w-7 place-items-center rounded hover:bg-white/15 cursor-pointer">
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Tebal"
              aria-label="Tebal"
              aria-pressed={e.bold}
              onClick={() => onChange({ bold: !e.bold })}
              className={`grid h-7 w-7 place-items-center rounded cursor-pointer ${e.bold ? 'bg-amber-400 text-slate-950' : 'hover:bg-white/15'}`}
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <input
              type="color"
              aria-label="Warna teks"
              value={`#${e.color.map((c) => c.toString(16).padStart(2, '0')).join('')}`}
              onChange={(ev) => {
                const h = ev.target.value;
                onChange({ color: [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] });
              }}
              className="h-7 w-7 cursor-pointer rounded bg-transparent"
            />
            <button type="button" title={e.cover ? 'Batalkan perubahan' : 'Hapus teks'} aria-label="Hapus" onClick={onRemove} className="grid h-7 w-7 place-items-center rounded text-red-300 hover:bg-white/15 cursor-pointer">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </>
  );
};
