import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { readXlsxGrid } from '../../utils/xlsxGrid';
import { buildBannerPdf } from './bannerPdf';
import { buildReport, longDate, parseBannerSheet, reportFileName, type BannerReport } from './bannerReport';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

/** Operasional → Laporan Banner: unggah ekspor request banner & plank, hasilnya PDF daftar cek stok. */
export const LaporanBannerPage: React.FC = () => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<BannerReport | null>(null);
  const [pdf, setPdf] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => void (pdf && URL.revokeObjectURL(pdf.url)), [pdf]);

  const open = async (f: File) => {
    setError(null);
    setBusy(true);
    try {
      const sheets = await readXlsxGrid(await f.arrayBuffer()).catch(() => {
        throw new Error('File tidak bisa dibaca. Gunakan file Excel hasil unduhan request banner & plank (.xls / .xlsx).');
      });
      let items = null;
      let lastErr: Error | null = null;
      for (const s of sheets) {
        try {
          items = parseBannerSheet(s);
          break;
        } catch (e) {
          lastErr = e as Error;
        }
      }
      if (!items) throw lastErr ?? new Error('Sheet kosong.');
      if (!items.length) throw new Error('Tidak ada baris banner/plank di file ini.');
      const r = buildReport(items, f.name);
      const blob = await buildBannerPdf(r);
      setReport(r);
      setPdf({ blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      setError((e as Error).message || 'Laporan gagal dibuat.');
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!pdf || !report) return;
    const a = document.createElement('a');
    a.href = pdf.url;
    a.download = reportFileName(report.date);
    a.click();
  };

  const kantorCount = report ? new Set(report.items.map((i) => i.kantor)).size : 0;
  const checked = report ? report.items.filter((i) => i.stokFisik !== '').length : 0;

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Operasional · Banner</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Banner</h1>
        <p className="mt-1 text-sm text-slate-600">Unggah file Excel request banner & plank, portal menyusunnya menjadi PDF daftar pengecekan stok per kantor.</p>

        <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className={card}>
              <button type="button" className={report ? ghostBtn : primaryBtn} disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} {report ? 'Ganti file Excel' : 'Unggah file Excel'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                aria-label="Unggah file Excel request banner"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void open(f);
                }}
              />
              {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

              {report && (
                <>
                  <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
                      <dt className="text-xs text-slate-500">Tanggal cek</dt>
                      <dd className="font-semibold text-slate-900">{longDate(report.date)}</dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
                      <dt className="text-xs text-slate-500">Jumlah item</dt>
                      <dd className="font-semibold text-slate-900">{report.items.length}</dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
                      <dt className="text-xs text-slate-500">Total stok program</dt>
                      <dd className="font-semibold text-slate-900">{report.totalProgram}</dd>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100">
                      <dt className="text-xs text-slate-500">Kantor</dt>
                      <dd className="font-semibold text-slate-900">{kantorCount}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-slate-500">
                    {checked} dari {report.items.length} item sudah ada stok fisiknya. Sumber: {report.source}
                  </p>
                  <button type="button" className={`${primaryBtn} mt-4 w-full`} onClick={download}>
                    <Download className="h-4 w-4" /> Unduh PDF
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">Pratinjau PDF</p>
              {pdf ? (
                <iframe title="Pratinjau laporan banner" src={pdf.url} className="mt-3 h-[75vh] w-full rounded-xl ring-1 ring-slate-200" />
              ) : (
                <div className="mt-3 grid h-64 place-items-center rounded-xl bg-slate-50 text-sm text-slate-400 ring-1 ring-slate-100">
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Unggah file Excel untuk melihat laporan.'}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
