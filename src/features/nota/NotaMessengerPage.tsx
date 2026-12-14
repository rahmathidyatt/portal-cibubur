import React, { useEffect, useMemo, useState } from 'react';
import { Download, Inbox, Loader2, MapPinned, MessagesSquare, Plus, Send, Share2, Trash2 } from 'lucide-react';
import { openBrightonChat } from '../../utils/brightonChat';
import { useAdmin } from '../../hooks/useAdmin';
import { useMyRole } from '../kantor/role';
import { saveNota, useNotas, type NotaDraft, type SavedNota } from './notaStore';
import { minutesNowInJakarta, todayInJakarta } from '../../utils/schedule';
import { CopyTextBlock } from '../../components/CopyTextBlock';
import { NOTA_FROM_ORDER_KEY } from './OrderMasukPage';
import { mapsRouteUrl, routeDistance } from './notaRoute';
import { buildNotaMessage, buildPhotoMessage, normalizeWa, NOTA_SENDERS, type NotaSender } from './notaMessages';
import { canvasToPng, downloadBytes } from '../floortime/posterRenderer';
import {
  calculateTotal,
  DEFAULT_NOTA_CONFIG,
  DEFAULT_REKENING,
  emptyJob,
  exampleOnePoint,
  exampleTwoPoints,
  formatDateDisplay,
  formatNumberId,
  formatRupiah,
  MAX_TEMPLATE_ROWS,
  sanitizeFilename,
  type NotaConfig,
  type NotaJob
} from './notaCalc';
import { notaPdfFromPng, renderNotaCanvas } from './notaRenderer';

const input =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400';
const card = 'bg-white border border-slate-200 rounded-2xl p-5';
const btn =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-bold rounded-lg border cursor-pointer disabled:opacity-50';

const savedFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

export const NotaMessengerPage: React.FC = () => {
  const today = todayInJakarta();
  const [config, setConfig] = useState<NotaConfig>(DEFAULT_NOTA_CONFIG);
  const [tglRequest, setTglRequest] = useState<string>(today);
  const [namaAgent, setNamaAgent] = useState<string>('');
  const [kantor, setKantor] = useState<string>('HUB CIBUBUR');
  const [pembayaran, setPembayaran] = useState<string>('Cash/Transfer');
  const [rekening, setRekening] = useState<string>(DEFAULT_REKENING);
  const [estimasi, setEstimasi] = useState<string>(today);
  /** KM rute yang dipilih messenger di Google Maps. */
  const [routeKm, setRouteKm] = useState<number>(0);
  const [jobs, setJobs] = useState<NotaJob[]>([emptyJob()]);
  const { session, auth } = useAdmin();
  const role = useMyRole();
  const notas = useNotas();
  /** Order asal (dari Order masuk) & nota tersimpan yang sedang dibuka. */
  const [orderId, setOrderId] = useState<number | null>(null);
  const [notaId, setNotaId] = useState<string | null>(null);
  const [waNumber, setWaNumber] = useState('');
  const [senderPick, setSenderPick] = useState<NotaSender | null>(null);
  const sender: NotaSender = senderPick ?? (role === 'messenger' ? 'Messenger' : 'Operasional');
  const [saving, setSaving] = useState(false);
  const waiting = (notas ?? []).filter((n) => n.status === 'menunggu');
  const stops = jobs.filter((j) => j.alamat.trim()).length;
  const { distanceKm, multiplier } = routeDistance(routeKm, stops);
  const routeUrl = mapsRouteUrl(jobs.map((j) => j.alamat));

  // Dari Order masuk → "Buat nota": isi otomatis nama agen, alamat, tugas & tanggal.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(NOTA_FROM_ORDER_KEY);
      if (!raw) return;
      sessionStorage.removeItem(NOTA_FROM_ORDER_KEY);
      const o = JSON.parse(raw) as { orderId?: number; namaAgent: string; alamat: string; tugas: string; tglRequest: string; estimasi: string | null };
      setOrderId(typeof o.orderId === 'number' ? o.orderId : null);
      setNotaId(null);
      setNamaAgent(o.namaAgent);
      setJobs([{ alamat: o.alamat, tugas: o.tugas, keterangan: '' }]);
      setTglRequest(o.tglRequest);
      if (o.estimasi) setEstimasi(o.estimasi);
      setRouteKm(0);
    } catch {
      /* abaikan isian yang rusak */
    }
  }, []);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendNote, setSendNote] = useState<string | null>(null);

  const result = useMemo(() => calculateTotal(distanceKm, jobs, config), [distanceKm, jobs, config]);
  const meta = { tglRequest, namaAgent, kantor, pembayaran, rekening, estimasiTanggal: estimasi };
  const fileSuffix = sanitizeFilename(`${formatDateDisplay(tglRequest)}_${namaAgent || 'agent'}`);

  // Pratinjau diperbarui sesaat setelah input berhenti berubah.
  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(async () => {
      try {
        const canvas = await renderNotaCanvas(meta, jobs, result, config);
        if (!cancelled) setPreviewUrl(canvas.toDataURL('image/png'));
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal membuat pratinjau.');
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tglRequest, namaAgent, kantor, pembayaran, rekening, estimasi, jobs, result, config]);

  const download = async (kind: 'png' | 'pdf') => {
    const png = await canvasToPng(await renderNotaCanvas(meta, jobs, result, config));
    if (kind === 'png') downloadBytes(png, `nota_smart_messenger_${fileSuffix}.png`, 'image/png');
    else downloadBytes(await notaPdfFromPng(png), `nota_smart_messenger_${fileSuffix}.pdf`, 'application/pdf');
  };

  /**
   * Kirim nota (gambar PNG) + BC nota ke WhatsApp. HP: menu bagikan (pilih WhatsApp lalu kontak agen).
   * Komputer: gambar diunduh & WhatsApp Web terbuka berisi teks BC. Teks BC juga disalin sebagai cadangan.
   */
  /** Brighton Chat: gambar nota diunduh & teks BC disalin, lalu Brighton Chat dibuka (belum ada API kirim otomatis). */
  const sendBrightonChat = async () => {
    setSending(true);
    setSendNote(null);
    setError(null);
    try {
      const text = buildNotaMessage(meta, jobs, result, minutesNowInJakarta(), sender);
      // Tab dibuka langsung (masih dalam klik) agar tidak diblokir sebagai pop-up; gambar disiapkan sesudahnya.
      const copied = await openBrightonChat(text);
      const png = await canvasToPng(await renderNotaCanvas(meta, jobs, result, config));
      downloadBytes(png, `nota_smart_messenger_${fileSuffix}.png`, 'image/png');
      setSendNote(
        copied
          ? 'Brighton Chat terbuka, teks BC tersalin & gambar nota diunduh. Buka chat agen, tempel teks, lampirkan gambar, lalu kirim.'
          : 'Brighton Chat terbuka & gambar nota diunduh. Salin teks BC di bawah, lalu kirim bersama gambar.'
      );
      try {
        await persist('terkirim');
      } catch {
        setError('Nota dibuka di Brighton Chat, tetapi catatan pengirimannya gagal disimpan.');
      }
    } catch (e) {
      setError((e as Error).message || 'Gagal menyiapkan nota.');
    } finally {
      setSending(false);
    }
  };

  const sendWhatsApp = async () => {
    setSending(true);
    setSendNote(null);
    setError(null);
    try {
      const text = buildNotaMessage(meta, jobs, result, minutesNowInJakarta(), sender);
      const wa = normalizeWa(waNumber);
      if (waNumber.trim() && !wa) throw new Error('Nomor WhatsApp agen tidak valid. Contoh: 0812xxxxxxxx.');
      const png = await canvasToPng(await renderNotaCanvas(meta, jobs, result, config));
      const name = `nota_smart_messenger_${fileSuffix}.png`;
      const file = new File([png as BlobPart], name, { type: 'image/png' });
      let copied = false;
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        /* clipboard tidak diizinkan */
      }
      let done = false;
      if (wa) {
        // Nomor agen diisi: langsung buka chat agen berisi teks BC; gambar nota diunduh untuk dilampirkan.
        downloadBytes(png, name, 'image/png');
        window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        setSendNote('Chat WhatsApp agen terbuka berisi teks BC dan gambar nota sudah diunduh. Lampirkan gambar nota di chat tersebut.');
        done = true;
      } else if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text });
          setSendNote(copied ? 'Bila teks BC tidak ikut terkirim, tempel (paste) di chat WhatsApp, teksnya sudah tersalin.' : null);
          done = true;
        } catch (e) {
          if ((e as Error).name !== 'AbortError') throw e;
        }
      } else {
        downloadBytes(png, name, 'image/png');
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        setSendNote('Gambar nota sudah diunduh dan WhatsApp terbuka berisi teks BC. Pilih kontak agen, lalu lampirkan gambar nota.');
        done = true;
      }
      if (done) {
        try {
          await persist('terkirim');
        } catch {
          setError('Nota terkirim, tetapi catatan pengirimannya gagal disimpan.');
        }
      }
    } catch (e) {
      setError((e as Error).message || 'Nota gagal dikirim.');
    } finally {
      setSending(false);
    }
  };

  const draft = (): NotaDraft => ({ tglRequest, namaAgent, kantor, pembayaran, rekening, estimasi, routeKm, jobs, config, waNumber });

  /** Simpan nota ke daftar bersama (menunggu = diserahkan ke Operasional; terkirim = sudah dikirim ke agen). */
  const persist = async (status: 'menunggu' | 'terkirim') => {
    const id = await saveNota({ id: notaId, orderId, draft: draft(), total: result.total, distanceKm, status }, session?.email ?? '', auth);
    setNotaId(id);
    return id;
  };

  const handOver = async () => {
    setError(null);
    setSendNote(null);
    if (!namaAgent.trim() || !jobs.some((j) => j.alamat.trim())) {
      setError('Isi nama agen dan minimal satu alamat sebelum diserahkan.');
      return;
    }
    setSaving(true);
    try {
      await persist('menunggu');
      setSendNote('Nota sudah diserahkan ke Operasional dan muncul di daftar “Nota menunggu dikirim”.');
    } catch (e) {
      setError((e as Error).message || 'Nota gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const openSaved = (n: SavedNota) => {
    const d = n.data;
    setTglRequest(d.tglRequest);
    setNamaAgent(d.namaAgent);
    setKantor(d.kantor);
    setPembayaran(d.pembayaran);
    setRekening(d.rekening);
    setEstimasi(d.estimasi);
    setRouteKm(d.routeKm);
    setJobs(d.jobs.length ? d.jobs : [emptyJob()]);
    setConfig({ ...DEFAULT_NOTA_CONFIG, ...d.config });
    setWaNumber(d.waNumber ?? '');
    setOrderId(n.order_id);
    setNotaId(n.id);
    setError(null);
    setSendNote(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyExample = (ex: { distanceKm: number; jobs: NotaJob[]; namaAgent: string }) => {
    // Contoh berisi jarak total; 1 alamat → KM rute sekali jalan = total ÷ 2.
    setRouteKm(routeDistance(1, ex.jobs.filter((j) => j.alamat.trim()).length).multiplier === 2 ? ex.distanceKm / 2 : ex.distanceKm);
    setJobs(ex.jobs);
    setNamaAgent(ex.namaAgent);
    setKantor('HUB CIBUBUR');
    setPembayaran('Cash/Transfer');
    setRekening(DEFAULT_REKENING);
  };

  const updateJob = (i: number, patch: Partial<NotaJob>) => setJobs(jobs.map((j, idx) => (idx === i ? { ...j, ...patch } : j)));
  const num = (v: string) => (v === '' ? 0 : Number(v));

  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Smart Messenger</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Nota</h1>
        <p className="mt-1 text-sm text-slate-600">Cek rute di Google Maps, hitung tagihan messenger, lalu unduh atau kirim notanya.</p>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-5">
            {role !== 'messenger' && waiting.length > 0 && (
              <div className={`${card} !border-amber-300 bg-amber-50/60`}>
                <p className="flex items-center gap-2 text-sm font-bold text-slate-950">
                  <Inbox className="h-4 w-4 text-amber-600" aria-hidden="true" /> Nota menunggu dikirim
                  <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] text-white">{waiting.length}</span>
                </p>
                <ul className="mt-3 space-y-2">
                  {waiting.map((n) => (
                    <li key={n.id} className={`flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ${n.id === notaId ? 'ring-amber-400' : 'ring-slate-200'}`}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">{n.agent || 'Agen'}</span>
                        <span className="block text-xs text-slate-500">
                          {formatRupiah(n.total)} · {formatNumberId(n.distance_km)} KM · {savedFmt.format(new Date(n.created_at))}
                          {n.created_by ? ` · ${n.created_by.split('@')[0]}` : ''}
                        </span>
                      </span>
                      <button type="button" onClick={() => openSaved(n)} className={`${btn} border-slate-950 bg-slate-950 text-white`}>
                        Buka
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className={card}>
              <p className="text-sm font-bold text-slate-950">1. Data request</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  Tgl request
                  <input type="date" value={tglRequest} onChange={(e) => setTglRequest(e.target.value)} className={`${input} mt-1`} />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Estimasi pengerjaan
                  <input type="date" value={estimasi} onChange={(e) => setEstimasi(e.target.value)} className={`${input} mt-1`} />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Nama agent
                  <input value={namaAgent} onChange={(e) => setNamaAgent(e.target.value)} placeholder="Mis. RUDY" className={`${input} mt-1`} />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Kantor
                  <input value={kantor} onChange={(e) => setKantor(e.target.value)} className={`${input} mt-1`} />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Pembayaran
                  <select value={pembayaran} onChange={(e) => setPembayaran(e.target.value)} className={`${input} mt-1`}>
                    {['Cash/Transfer', 'Cash', 'Transfer'].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  No rekening (jika transfer)
                  <input value={rekening} onChange={(e) => setRekening(e.target.value)} className={`${input} mt-1`} />
                </label>
              </div>
            </div>

            <div className={card}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-slate-950">2. Data pekerjaan</p>
                <button
                  type="button"
                  disabled={jobs.length >= MAX_TEMPLATE_ROWS}
                  onClick={() => setJobs([...jobs, emptyJob()])}
                  className={`${btn} border-slate-300 bg-white text-slate-800`}
                >
                  <Plus className="w-4 h-4" />
                  Titik
                </button>
              </div>

              <ul className="mt-3 space-y-3">
                {jobs.map((job, i) => (
                  <li key={i} className="rounded-xl border border-slate-200 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">Titik {i + 1}</span>
                      {jobs.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Hapus titik ${i + 1}`}
                          onClick={() => setJobs(jobs.filter((_, idx) => idx !== i))}
                          className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <textarea
                      aria-label={`Alamat titik ${i + 1}`}
                      value={job.alamat}
                      onChange={(e) => updateJob(i, { alamat: e.target.value })}
                      placeholder="Alamat lengkap, mis. Workshop Multiteknik, Jl. Alternatif Cibubur No. 12"
                      rows={2}
                      className={`${input} resize-y min-h-[2.75rem] [field-sizing:content] leading-snug`}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input aria-label={`Tugas titik ${i + 1}`} value={job.tugas} onChange={(e) => updateJob(i, { tugas: e.target.value })} placeholder="Tugas" className={input} />
                      <input aria-label={`Keterangan titik ${i + 1}`} value={job.keterangan} onChange={(e) => updateJob(i, { keterangan: e.target.value })} placeholder="Keterangan (opsional)" className={input} />
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4 rounded-xl bg-amber-50/70 p-3 ring-1 ring-amber-200">
                <p className="text-xs font-bold text-slate-800">Jarak (Google Maps)</p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {stops <= 1
                    ? 'Buka rute Kantor HUB → alamat, pilih rute yang dipakai, lalu ketik KM-nya. Portal menghitung pulang-pergi (× 2).'
                    : 'Buka rute keliling Kantor HUB → semua alamat → kembali ke Kantor, pilih rute, lalu ketik total KM-nya.'}
                </p>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <a
                    href={routeUrl ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-disabled={!routeUrl}
                    onClick={(e) => !routeUrl && e.preventDefault()}
                    className={`${btn} border-slate-950 bg-slate-950 text-white ${routeUrl ? 'hover:bg-slate-800' : 'pointer-events-none opacity-50'}`}
                  >
                    <MapPinned className="w-4 h-4" /> Buka rute di Google Maps
                  </a>
                  <label className="min-w-[140px] flex-1 text-xs font-semibold text-slate-700">
                    KM rute dipilih
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      inputMode="decimal"
                      value={routeKm || ''}
                      onChange={(e) => setRouteKm(Math.max(0, num(e.target.value)))}
                      placeholder="mis. 3,7"
                      className={`${input} mt-1`}
                    />
                  </label>
                </div>
                {routeKm > 0 && (
                  <p className="mt-2 text-xs text-slate-700">
                    Jarak akumulasi:{' '}
                    <b>
                      {multiplier === 2 ? `${formatNumberId(routeKm)} × 2 = ` : ''}
                      {formatNumberId(distanceKm)} KM
                    </b>
                    {config.enableMinimumBbm && distanceKm < config.minimumDistanceKm ? ` → dibulatkan ke minimum ${formatNumberId(config.minimumDistanceKm)} KM (${formatRupiah(config.minimumBbm)})` : ''}
                  </p>
                )}
              </div>
            </div>

            <details className={card}>
              <summary className="text-sm font-bold text-slate-950 cursor-pointer">Aturan perhitungan & data contoh</summary>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {(
                  [
                    ['tariffPerKm', 'Tarif BBM per KM', 100],
                    ['minimumDistanceKm', 'Batas minimum jarak (KM)', 0.5],
                    ['minimumBbm', 'Tarif minimum BBM', 500],
                    ['serviceFeePerPoint', 'Biaya jasa per titik', 500]
                  ] as const
                ).map(([key, label, step]) => (
                  <label key={key} className="text-xs font-semibold text-slate-700">
                    {label}
                    <input
                      type="number"
                      min={0}
                      step={step}
                      value={config[key]}
                      onChange={(e) => setConfig({ ...config, [key]: Math.max(0, num(e.target.value)) })}
                      className={`${input} mt-1`}
                    />
                  </label>
                ))}
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={config.enableMinimumBbm}
                  onChange={(e) => setConfig({ ...config, enableMinimumBbm: e.target.checked })}
                />
                Aktifkan tarif minimum BBM
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => applyExample(exampleOnePoint())} className={`${btn} border-slate-300 bg-white text-slate-800`}>
                  Contoh 1 alamat
                </button>
                <button type="button" onClick={() => applyExample(exampleTwoPoints())} className={`${btn} border-slate-300 bg-white text-slate-800`}>
                  Contoh 2 alamat
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRouteKm(0);
                    setJobs([emptyJob()]);
                    setNamaAgent('');
                    setWaNumber('');
                    setOrderId(null);
                    setNotaId(null);
                  }}
                  className={`${btn} border-slate-300 bg-white text-slate-800`}
                >
                  Kosongkan form
                </button>
              </div>
            </details>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Titik', String(result.jobCount)],
                ['BBM', formatRupiah(result.bbmFee)],
                ['Jasa', formatRupiah(result.serviceFee)],
                ['Total', formatRupiah(result.total)]
              ].map(([label, value]) => (
                <div key={label} className={`${card} !p-4`}>
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className={`mt-0.5 font-bold text-slate-950 ${label === 'Total' ? 'text-lg' : 'text-base'}`}>{value}</p>
                </div>
              ))}
            </div>
            <div className={`${card} text-sm text-slate-700 space-y-1`}>
              <p>
                BBM awal: {formatNumberId(result.distanceKm)} KM × {formatRupiah(config.tariffPerKm)} = {formatRupiah(result.rawBbmFee)}
              </p>
              <p>
                BBM dipakai: <b>{formatRupiah(result.bbmFee)}</b>. {result.minimumNote}
              </p>
              <p>
                Jasa pasang: {result.jobCount} titik × {formatRupiah(config.serviceFeePerPoint)} = {formatRupiah(result.serviceFee)}
              </p>
              <p className="pt-1 font-bold text-slate-950">Total tagihan: {formatRupiah(result.total)}</p>
            </div>
            <div className={card}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-950">Pratinjau nota</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void sendWhatsApp()}
                    className={`${btn} border-emerald-600 bg-emerald-600 text-white disabled:opacity-60`}
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Kirim ke WhatsApp
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void sendBrightonChat()}
                    className={`${btn} border-slate-950 bg-slate-950 text-white disabled:opacity-60`}
                  >
                    <MessagesSquare className="w-4 h-4" />
                    Brighton Chat
                  </button>
                  <button type="button" onClick={() => void download('pdf')} className={`${btn} border-amber-400 bg-amber-400 text-slate-950`}>
                    <Download className="w-4 h-4" />
                    PDF
                  </button>
                  <button type="button" onClick={() => void download('png')} className={`${btn} border-slate-300 bg-white text-slate-800`}>
                    <Download className="w-4 h-4" />
                    Gambar
                  </button>
                </div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="text-xs font-semibold text-slate-700">
                  Dikirim oleh
                  <div role="radiogroup" aria-label="Dikirim oleh" className="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                    {NOTA_SENDERS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        role="radio"
                        aria-checked={sender === s}
                        onClick={() => setSenderPick(s)}
                        className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-bold ${sender === s ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-600 hover:bg-white'}`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="text-xs font-semibold text-slate-700">
                  No. WhatsApp agen (opsional)
                  <input
                    type="tel"
                    inputMode="tel"
                    value={waNumber}
                    onChange={(e) => setWaNumber(e.target.value)}
                    placeholder="mis. 0812xxxxxxxx"
                    className={`${input} mt-1`}
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" disabled={saving} onClick={() => void handOver()} className={`${btn} border-slate-950 bg-white text-slate-950`}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                  Serahkan ke Operasional
                </button>
                {notaId && (
                  <span className="text-xs text-slate-500">
                    {(notas ?? []).find((n) => n.id === notaId)?.status === 'terkirim' ? 'Nota ini sudah tercatat terkirim.' : 'Nota ini tersimpan (menunggu dikirim).'}
                  </span>
                )}
              </div>
              {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
              {sendNote && <p className="mt-2 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-800 ring-1 ring-emerald-200">{sendNote}</p>}
              {previewUrl ? (
                <img src={previewUrl} alt="Pratinjau nota smart messenger" className="mt-3 w-full rounded-lg border border-slate-200" />
              ) : (
                <p className="mt-3 text-sm text-slate-500">Membuat pratinjau…</p>
              )}
            </div>
            <div className={`${card} space-y-3`}>
              <div>
                <p className="text-sm font-bold text-slate-950">Pesan WhatsApp untuk agen</p>
                <p className="mt-0.5 text-xs text-slate-500">Bahasa formal & sopan, siap disalin. Sesuaikan bila perlu sebelum dikirim.</p>
              </div>
              <CopyTextBlock text={buildNotaMessage(meta, jobs, result, minutesNowInJakarta(), sender)} label="BC kirim nota" rows={12} />
              <CopyTextBlock text={buildPhotoMessage(meta, jobs, minutesNowInJakarta(), sender)} label="BC kirim foto dokumentasi" rows={9} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
