import React, { useEffect, useMemo, useState } from 'react';
import { Download, Loader2, Search } from 'lucide-react';
import { useAdmin } from '../../hooks/useAdmin';
import { parseAnswers, scoreDisc } from './discCalc';
import { discPdf, renderDisc } from './discRender';
import { ageAt, searchDisc, submittedLabel, testDateIso, testDateLabel, type DiscRow } from './discStore';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const input =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400';
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'peserta';

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Operasional → DISC: cari nama di hasil tes DISC, hasil Software DISC langsung jadi gambar & PDF. */
export const DiscPage: React.FC = () => {
  const { auth } = useAdmin();
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<DiscRow[] | null>(null);
  const [picked, setPicked] = useState<DiscRow | null>(null);
  const [birth, setBirth] = useState('');
  const [gender, setGender] = useState('');
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<'pdf' | 'png' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const answers = useMemo(() => (picked ? parseAnswers(picked.answers) : null), [picked]);
  // Usia dihitung otomatis dari tanggal lahir, pada tanggal tes.
  const age = picked ? ageAt(birth, testDateIso(picked.timestamp)) : '';
  const sheet = useMemo(() => {
    if (!picked || !answers) return null;
    return { name: picked.name.trim().toUpperCase(), age, gender, testDate: testDateLabel(picked.timestamp), result: scoreDisc(answers) };
  }, [picked, answers, age, gender]);

  useEffect(() => {
    if (!sheet) {
      setPreview(null);
      return;
    }
    const t = window.setTimeout(() => setPreview(renderDisc(sheet).toDataURL('image/jpeg', 0.85)), 150);
    return () => window.clearTimeout(t);
  }, [sheet]);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setError(null);
    setPicked(null);
    try {
      const found = await searchDisc(query, auth);
      setRows(found);
      if (found.length) setPicked(found[0]);
    } catch (err) {
      setRows(null);
      setError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const save = async (kind: 'pdf' | 'png') => {
    if (!sheet) return;
    setBusy(kind);
    setError(null);
    try {
      const c = renderDisc(sheet);
      const base = `hasil-disc-${slug(sheet.name)}`;
      if (kind === 'png') {
        const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat PNG.'))), 'image/png'));
        downloadBlob(blob, `${base}.png`);
      } else downloadBlob(await discPdf(c), `${base}.pdf`);
    } catch (err) {
      setError((err as Error).message || 'Hasil DISC gagal dibuat.');
    } finally {
      setBusy(null);
    }
  };

  const undefinedGraphs = sheet ? [sheet.result.pattern1, sheet.result.pattern2, sheet.result.pattern3].filter((p) => p === null).length : 0;

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Operasional</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">DISC</h1>
        <p className="mt-1 text-sm text-slate-600">
          Ketik nama calon PA, jawaban tes DISC diambil dari Google Sheet hasil tes lalu dihitung dengan rumus Software DISC. Hasilnya bisa diunduh sebagai PDF dan PNG.
        </p>

        <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className={card}>
              <form onSubmit={(e) => void search(e)}>
                <label className="block">
                  <span className={labelCls}>Nama peserta</span>
                  <div className="flex gap-2">
                    <input className={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="mis. Brigita" />
                    <button type="submit" className={primaryBtn} disabled={searching || query.trim().length < 3}>
                      {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Cari
                    </button>
                  </div>
                </label>
                <p className="mt-2 text-xs text-slate-500">Hanya jawaban yang masuk mulai 1 Desember 2026 yang dicari.</p>
              </form>

              {rows && rows.length === 0 && <p className="mt-4 rounded-lg bg-stone-50 p-3 text-sm text-slate-600 ring-1 ring-slate-200">Nama tidak ditemukan.</p>}
              {rows && rows.length > 0 && (
                <div className="mt-4">
                  <p className={labelCls}>{rows.length > 1 ? `${rows.length} kiriman ditemukan, pilih salah satu` : 'Kiriman ditemukan'}</p>
                  <ul className="grid gap-2">
                    {rows.map((r, i) => {
                      const on = picked === r;
                      return (
                        <li key={`${r.timestamp}-${i}`}>
                          <button
                            type="button"
                            onClick={() => setPicked(r)}
                            className={`w-full cursor-pointer rounded-xl px-3 py-2.5 text-left ring-1 transition ${on ? 'bg-amber-50 ring-amber-400' : 'bg-white ring-slate-200 hover:bg-stone-50'}`}
                          >
                            <span className="block text-sm font-semibold text-slate-900">{r.name}</span>
                            <span className="block text-xs text-slate-500">
                              Dikirim {submittedLabel(r.timestamp)}
                              {i === 0 && rows.length > 1 ? ' · terbaru' : ''}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {picked && (
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={labelCls}>Tanggal lahir</span>
                    <input className={input} type="date" value={birth} max={testDateIso(picked.timestamp) ?? undefined} onChange={(e) => setBirth(e.target.value)} />
                    <span className="mt-1 block text-xs text-slate-500">{age ? `Usia saat tes: ${age} tahun` : 'Usia dihitung otomatis'}</span>
                  </label>
                  <label className="block">
                    <span className={labelCls}>Jenis kelamin</span>
                    <select className={input} value={gender} onChange={(e) => setGender(e.target.value)}>
                      <option value="">Pilih</option>
                      <option value="L">Laki-laki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                  </label>
                </div>
              )}

              {picked && !answers && (
                <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">Jawaban kiriman ini tidak lengkap, hasil tidak bisa dihitung.</p>
              )}
              {undefinedGraphs > 0 && (
                <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                  {undefinedGraphs} grafik tidak cocok dengan pola mana pun di Software DISC, jadi ditulis "Pola tidak terdefinisi".
                </p>
              )}
              {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" className={primaryBtn} disabled={!sheet || busy !== null} onClick={() => void save('pdf')}>
                  {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Unduh PDF
                </button>
                <button type="button" className={ghostBtn} disabled={!sheet || busy !== null} onClick={() => void save('png')}>
                  {busy === 'png' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Unduh PNG
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">Pratinjau</p>
              <div className="mt-3 grid place-items-center rounded-xl bg-slate-100 p-3">
                {preview ? (
                  <img src={preview} alt="Pratinjau hasil DISC" className="w-full max-w-[560px] bg-white shadow-md ring-1 ring-slate-200" />
                ) : (
                  <div className="grid aspect-[1/1.414] w-full max-w-[560px] place-items-center bg-white px-6 text-center text-sm text-slate-400">
                    Cari nama peserta untuk melihat hasil.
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
