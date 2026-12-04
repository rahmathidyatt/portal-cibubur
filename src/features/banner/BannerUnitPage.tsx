import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { buildBannerPdf } from './bannerPdf';
import { buildReport, longDate } from './bannerReport';
import { openUnitWorkbooks, unitName, unitTitle, type UnitBlock, type UnitWorkbookSet } from './unitReport';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

type Kind = 'xlsx' | 'pdf';

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Operasional → Banner → Banner Unit: file request banner dipecah menjadi report per bisnis unit (Excel & PDF). */
export const BannerUnitPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [set, setSet] = useState<UnitWorkbookSet | null>(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = async (f: File) => {
    setError(null);
    setBusy('open');
    try {
      const s = await openUnitWorkbooks(await f.arrayBuffer(), f.name).catch((e: Error) => {
        throw new Error(e.message.includes('Kolom') ? e.message : 'File tidak bisa dibaca. Gunakan file Excel hasil unduhan request banner & plank.');
      });
      if (!s.split.units.length) throw new Error('Tidak ada baris banner/plank di file ini.');
      setSet(s);
      setFileName(f.name);
    } catch (e) {
      setSet(null);
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const fileOf = async (unit: UnitBlock, kind: Kind) => {
    const title = unitTitle(unit.kantor, set!.split.date);
    if (kind === 'xlsx') {
      const bytes = await set!.build(unit);
      return { name: `${title}.xlsx`, blob: new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) };
    }
    const report = { ...buildReport(unit.items, fileName), date: set!.split.date };
    return { name: `${title}.pdf`, blob: await buildBannerPdf(report, title) };
  };

  const downloadOne = async (unit: UnitBlock, kind: Kind) => {
    setBusy(`${unit.kantor}|${kind}`);
    setError(null);
    try {
      const f = await fileOf(unit, kind);
      downloadBlob(f.blob, f.name);
    } catch (e) {
      setError((e as Error).message || 'Report gagal dibuat.');
    } finally {
      setBusy(null);
    }
  };

  const downloadAll = async () => {
    if (!set) return;
    setError(null);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const units = set.split.units;
      for (let i = 0; i < units.length; i++) {
        setBusy(`Menyiapkan ${i + 1}/${units.length}…`);
        for (const kind of ['xlsx', 'pdf'] as const) {
          const f = await fileOf(units[i], kind);
          zip.file(f.name, f.blob);
        }
      }
      setBusy('Menyusun ZIP…');
      const d = set.split.date;
      downloadBlob(await zip.generateAsync({ type: 'blob' }), `Report Banner Unit HUB Cibubur per ${String(d.getDate()).padStart(2, '0')} ${longDate(d).split(' ').slice(1).join(' ')}.zip`);
    } catch (e) {
      setError((e as Error).message || 'Report gagal dibuat.');
    } finally {
      setBusy(null);
    }
  };

  const units = set?.split.units ?? [];
  const totalItems = units.reduce((n, u) => n + u.items.length, 0);

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Operasional · Banner</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Banner Unit</h1>
        <p className="mt-1 text-sm text-slate-600">Unggah file request banner & plank yang sudah fix, portal memecahnya menjadi report per bisnis unit (Excel & PDF).</p>
        {set && (
          <p className="mt-1 text-xs text-slate-500">
            Nama file: <b className="font-semibold text-slate-700">{unitTitle(units[0].kantor, set.split.date)}</b>, dan seterusnya untuk tiap unit.
          </p>
        )}

        <div className={`${card} mt-6`}>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={set ? ghostBtn : primaryBtn} disabled={busy !== null} onClick={() => fileRef.current?.click()}>
              {busy === 'open' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} {set ? 'Ganti file Excel' : 'Unggah file Excel'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              aria-label="Unggah file Excel request banner untuk report unit"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void open(f);
              }}
            />
            {set && (
              <>
                <span className="text-sm text-slate-600">
                  {units.length} unit · {totalItems} item · per {longDate(set.split.date)}
                </span>
                <button type="button" className={`${primaryBtn} sm:ml-auto`} disabled={busy !== null} onClick={() => void downloadAll()}>
                  {busy && busy.includes('…') ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {busy && busy.includes('…') ? busy : 'Unduh semua (ZIP)'}
                </button>
              </>
            )}
          </div>
          {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

          {set && (
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {units.map((u) => {
                const program = u.items.reduce((n, it) => n + (Number(it.stokProgram) || 0), 0);
                return (
                  <li key={u.kantor} className="flex flex-wrap items-center gap-3 rounded-xl bg-stone-50 p-3 ring-1 ring-slate-200">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-400 text-sm font-bold text-slate-950">{unitName(u.kantor).slice(0, 2).toUpperCase()}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-950" title={unitTitle(u.kantor, set.split.date)}>
                        {u.kantor}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {u.items.length} item · stok program {program}
                      </span>
                    </span>
                    <span className="flex gap-1.5">
                      {(['xlsx', 'pdf'] as const).map((k) => (
                        <button key={k} type="button" className={ghostBtn} disabled={busy !== null} onClick={() => void downloadOne(u, k)} aria-label={`Unduh ${k === 'xlsx' ? 'Excel' : 'PDF'} ${unitName(u.kantor)}`}>
                          {busy === `${u.kantor}|${k}` ? <Loader2 className="h-4 w-4 animate-spin" /> : k === 'xlsx' ? <FileSpreadsheet className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                          {k === 'xlsx' ? 'Excel' : 'PDF'}
                        </button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};
