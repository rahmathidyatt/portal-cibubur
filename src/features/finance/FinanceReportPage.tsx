import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, FileUp, Loader2, X } from 'lucide-react';
import { looksLikeHtml } from './htmlTable';
import {
  BULAN,
  isoDate,
  parsePerPa,
  parseSectioned,
  parseTeam,
  periodOf,
  slotFromFileName,
  unitOf,
  WS_SLOTS,
  type PerPaReport,
  type SectionedReport,
  type TeamReport,
  type WsSlot
} from './wsParse';
import { buildWs, wsFileName, type WsCheck } from './wsBuild';
import { writeXlsx } from './xlsxStyled';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 hover:bg-amber-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const input =
  'w-full rounded-xl bg-white px-3 py-2 text-sm text-slate-900 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400';

type Parsed =
  | { slot: 1; data: PerPaReport }
  | { slot: 2 | 4 | 6 | 7 | 8; data: SectionedReport }
  | { slot: 3 | 5; data: TeamReport };

interface Loaded {
  fileName: string;
  parsed: Parsed;
  summary: string;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Tebak nomor file dari isinya bila nama file tidak diawali nomor. */
function slotFromContent(html: string): WsSlot | null {
  if (/Komisi \(Rp\.\)/.test(html)) return 1;
  if (/MASTER CONNECTING/i.test(html)) return 8;
  if (/MASTER PRINCIPAL/i.test(html)) return 6;
  if (/BUSINESS MANAGER\s/i.test(html) && /Jabatan/.test(html)) return 7;
  if (/Kantor PA/.test(html)) {
    const rep = parseSectioned(html);
    const rows = rep.sections.flatMap((s) => s.rows);
    return rows.length > 0 && rows.every((r) => /settled/i.test(r.Settled ?? '')) ? 4 : 2;
  }
  return null;
}

function parseSlot(slot: WsSlot, html: string): Loaded['parsed'] {
  if (slot === 1) return { slot, data: parsePerPa(html) };
  if (slot === 3 || slot === 5) return { slot, data: parseTeam(html) };
  return { slot, data: parseSectioned(html) };
}

function summaryOf(p: Parsed): string {
  if (p.slot === 1) return `${p.data.agents.length} agen, ${p.data.agents.reduce((a, b) => a + b.closings.length, 0)} closing`;
  if (p.slot === 3 || p.slot === 5) return `${p.data.blocks.length} BM, ${p.data.blocks.reduce((a, b) => a + b.members.length, 0)} anak buah`;
  const rows = p.data.sections.reduce((a, s) => a + s.rows.length, 0);
  return `${rows} baris`;
}

/** Finance → Laporan: 8 file ekspor bulanan → satu file Laporan WS (.xlsx). Diolah di browser, tidak disimpan ke server. */
export const FinanceReportPage: React.FC = () => {
  const multiRef = useRef<HTMLInputElement>(null);
  const slotRef = useRef<HTMLInputElement>(null);
  const [targetSlot, setTargetSlot] = useState<WsSlot | null>(null);
  const [files, setFiles] = useState<Partial<Record<WsSlot, Loaded>>>({});
  const [errors, setErrors] = useState<string[]>([]);
  const [unit, setUnit] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [bestMe, setBestMe] = useState<'auto' | 'kosong'>('auto');
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState<WsCheck[] | null>(null);

  const ready = WS_SLOTS.every((s) => files[s.slot]);
  const missing = WS_SLOTS.filter((s) => !files[s.slot]);

  /** Isi otomatis unit & periode dari file (bisa diubah admin). */
  const autofill = (next: Partial<Record<WsSlot, Loaded>>) => {
    const sectioned = ([4, 2, 6, 8, 7] as WsSlot[])
      .map((s) => next[s]?.parsed)
      .filter((p): p is Extract<Parsed, { slot: 2 | 4 | 6 | 7 | 8 }> => !!p && p.slot !== 1 && p.slot !== 3 && p.slot !== 5);
    const office = sectioned.find((p) => p.data.office)?.data.office ?? (next[1]?.parsed.slot === 1 ? next[1].parsed.data.office : '');
    if (office && !unit) setUnit(unitOf(office));
    const settledLike = sectioned.find((p) => p.slot === 4) ?? sectioned[0];
    if (settledLike && !month) {
      const per = periodOf(settledLike.data.sections.flatMap((s) => s.rows.map((r) => isoDate(r['Tgl Realisasi']) ?? '')));
      if (per) {
        setMonth(per.month);
        setYear(per.year);
      }
    }
  };

  const addFiles = async (list: File[], forced: WsSlot | null) => {
    setChecks(null);
    const errs: string[] = [];
    const next = { ...files };
    for (const f of list) {
      try {
        const text = await f.text();
        if (!looksLikeHtml(text)) throw new Error('bukan file ekspor sistem (tabel HTML .xls)');
        const slot = forced ?? slotFromFileName(f.name) ?? slotFromContent(text);
        if (!slot) throw new Error('nomor file tidak dikenali; awali nama file dengan nomornya (mis. "3. ...") atau unggah lewat tombol slotnya');
        const parsed = parseSlot(slot, text);
        next[slot] = { fileName: f.name, parsed, summary: summaryOf(parsed) };
      } catch (e) {
        errs.push(`${f.name}: ${(e as Error).message}`);
      }
    }
    setFiles(next);
    setErrors(errs);
    autofill(next);
  };

  const preview = useMemo(() => (unit && month ? wsFileName(unit, month, year) : ''), [unit, month, year]);

  const download = async () => {
    setBusy(true);
    setErrors([]);
    try {
      const g = <S extends WsSlot>(s: S) => files[s]?.parsed.data;
      const res = buildWs({
        unit: unit.trim().toUpperCase(),
        month,
        year,
        bestMe,
        perPa: g(1) as PerPaReport,
        written: g(2) as SectionedReport,
        teamWritten: g(3) as TeamReport,
        settled: g(4) as SectionedReport,
        teamSettled: g(5) as TeamReport,
        master: g(6) as SectionedReport,
        leader: g(7) as SectionedReport,
        connecting: g(8) as SectionedReport
      });
      const bytes = await writeXlsx(res.sheets);
      downloadBlob(new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), res.fileName);
      setChecks(res.checks);
    } catch (e) {
      setErrors([(e as Error).message]);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFiles({});
    setChecks(null);
    setErrors([]);
    setUnit('');
    setMonth('');
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-700">Finance</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Laporan</h1>
        <p className="mt-1 text-sm text-slate-600">
          Unggah 8 file ekspor akhir bulan (nomor 1–8), lalu unduh Laporan WS dalam satu file Excel. File diolah di browser ini saja dan
          tidak disimpan ke server.
        </p>
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">1. File bulanan</h2>
          <div className="flex gap-2">
            {Object.keys(files).length > 0 && (
              <button type="button" className={ghostBtn} onClick={reset}>
                <X className="h-4 w-4" /> Kosongkan
              </button>
            )}
            <button type="button" className={primaryBtn} onClick={() => multiRef.current?.click()}>
              <FileUp className="h-4 w-4" /> Pilih file (bisa sekaligus 8)
            </button>
          </div>
        </div>
        <input
          ref={multiRef}
          type="file"
          multiple
          accept=".xls,.html,.htm"
          className="hidden"
          onChange={(e) => {
            const list = [...(e.target.files ?? [])];
            e.target.value = '';
            if (list.length) void addFiles(list, null);
          }}
        />
        <input
          ref={slotRef}
          type="file"
          accept=".xls,.html,.htm"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f && targetSlot) void addFiles([f], targetSlot);
          }}
        />
        <ul className="mt-4 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
          {WS_SLOTS.map(({ slot, label }) => {
            const f = files[slot];
            return (
              <li key={slot} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    f ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                  }`}
                >
                  {slot}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">{label}</p>
                  <p className="truncate text-xs text-slate-500">{f ? `${f.fileName} · ${f.summary}` : 'Belum ada file'}</p>
                </div>
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() => {
                    setTargetSlot(slot);
                    slotRef.current?.click();
                  }}
                >
                  {f ? 'Ganti' : 'Unggah'}
                </button>
              </li>
            );
          })}
        </ul>
        {errors.length > 0 && (
          <div className="mt-3 space-y-1 rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
            {errors.map((e) => (
              <p key={e} className="flex gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {e}
              </p>
            ))}
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900">2. Nama laporan</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-slate-600">
            Unit
            <input className={`${input} mt-1 uppercase`} value={unit} onChange={(e) => setUnit(e.target.value.toUpperCase())} placeholder="mis. GADING" />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Bulan
            <select className={`${input} mt-1`} value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="">Pilih bulan</option>
              {BULAN.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Tahun
            <input
              className={`${input} mt-1`}
              type="number"
              min={2020}
              max={2100}
              value={year}
              onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
            />
          </label>
        </div>
        <fieldset className="mt-4">
          <legend className="text-xs font-semibold text-slate-600">Tabel Best ME (sheet Gross Comm)</legend>
          <div className="mt-1.5 inline-flex rounded-xl bg-stone-100 p-1 ring-1 ring-slate-200">
            {(
              [
                ['auto', 'Isi otomatis'],
                ['kosong', 'Kosong']
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={bestMe === v}
                onClick={() => setBestMe(v)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold cursor-pointer ${
                  bestMe === v ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {bestMe === 'auto'
              ? 'Peringkat 7 agen teratas menurut total GC (komisi + koor) dan menurut QTY. Kolom CC & Lead diisi manual.'
              : 'Tabel dibiarkan kosong seperti contoh, untuk diisi manual di Excel.'}
          </p>
        </fieldset>
      </section>

      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900">3. Unduh</h2>
        {preview && <p className="mt-1 text-sm text-slate-600">{preview}</p>}
        {!ready && <p className="mt-1 text-xs text-amber-800">Masih kurang: {missing.map((m) => m.slot).join(', ')}.</p>}
        <button type="button" className={`${primaryBtn} mt-3`} disabled={!ready || !unit.trim() || !month || busy} onClick={() => void download()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Unduh Laporan (.xlsx)
        </button>
        {checks && (
          <div className="mt-4 rounded-xl bg-stone-50 p-3 ring-1 ring-slate-200">
            <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-amber-600" /> Cocokkan dengan total di file
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {checks.map((c) => (
                <li key={c.text} className={`flex gap-2 ${c.ok ? 'text-emerald-800' : 'text-red-700'}`}>
                  {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
                  {c.text}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};
