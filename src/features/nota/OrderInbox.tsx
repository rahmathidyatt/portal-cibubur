import React, { useMemo, useState } from 'react';
import { BadgeCheck, CalendarDays, ClipboardList, FileDown, Inbox, Loader2, MapPin, Receipt, Search } from 'lucide-react';
import { downloadBytes } from '../floortime/posterRenderer';
import { latestNotaByOrder, useNotas } from './notaStore';
import { buildOrderRekapPdf, rekapRows } from './orderRekapPdf';
import { useAdmin } from '../../hooks/useAdmin';
import { todayInJakarta } from '../../utils/schedule';
import { refreshOrders, setOrderStatus, useOrders } from './orderStore';
import { dueLabel, matchesOrder, orderMonth, sortOrders, STATUS_LABEL, STATUS_ORDER, taskText, type MessengerOrder, type OrderStatus } from './orders';

type Filter = OrderStatus | 'semua';

const STATUS_STYLE: Record<OrderStatus, { on: string; stripe: string; dot: string }> = {
  belum: { on: 'bg-red-600 text-white ring-red-600', stripe: 'bg-red-500', dot: 'bg-red-500' },
  proses: { on: 'bg-amber-400 text-slate-950 ring-amber-400', stripe: 'bg-amber-400', dot: 'bg-amber-400' },
  selesai: { on: 'bg-emerald-600 text-white ring-emerald-600', stripe: 'bg-emerald-500', dot: 'bg-emerald-500' }
};
const SHORT: Record<OrderStatus, string> = { belum: 'Belum', proses: 'Proses', selesai: 'Selesai' };
const DUE_TONE = {
  late: 'bg-red-50 text-red-700 ring-red-200',
  today: 'bg-amber-100 text-amber-900 ring-amber-300',
  soon: 'bg-orange-50 text-orange-800 ring-orange-200',
  later: 'bg-slate-50 text-slate-600 ring-slate-200',
  none: 'bg-slate-50 text-slate-500 ring-slate-200'
} as const;

const dayFmt = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const timeFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

function ago(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (min < 1) return 'baru saja';
  if (min < 60) return `${min} menit lalu`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} jam lalu`;
  return timeFmt.format(new Date(iso));
}

const OrderCard: React.FC<{ order: MessengerOrder; today: string; busy: boolean; onStatus: (s: OrderStatus) => void; onNota?: () => void }> = ({
  order,
  today,
  busy,
  onStatus,
  onNota
}) => {
  const due = dueLabel(order.work_date, today);
  const fresh = order.status === 'belum' && Date.now() - Date.parse(order.submitted_at) < 24 * 3600_000;
  const style = STATUS_STYLE[order.status];
  return (
    <li className="relative overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] ring-1 ring-slate-200 transition hover:shadow-md">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${style.stripe}`} />
      <div className="p-4 pl-5">
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-[15px] font-bold text-slate-950">{order.agent.trim() || 'Agen'}</span>
              {order.unit && <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">{order.unit}</span>}
              {fresh && <span className="animate-pulse rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">BARU</span>}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Masuk {ago(order.submitted_at)}</p>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${DUE_TONE[due.tone]}`}>
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {order.work_date ? `${dayFmt.format(new Date(`${order.work_date}T00:00:00Z`))} · ` : ''}
            {due.text}
          </span>
        </div>

        <p className="mt-3 flex gap-2 text-sm text-slate-800">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span className="min-w-0 break-words">{order.address || '-'}</span>
        </p>
        <p className="mt-1.5 flex gap-2 text-sm text-slate-700">
          <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span className="min-w-0 break-words">{taskText(order)}</span>
        </p>
        {/^ya/i.test(order.owner_confirmed ?? '') && (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Pemilik sudah konfirmasi
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <div role="radiogroup" aria-label={`Status order ${order.agent}`} className="inline-flex rounded-xl bg-slate-100 p-1">
            {STATUS_ORDER.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={order.status === s}
                disabled={busy}
                onClick={() => order.status !== s && onStatus(s)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:cursor-wait ${
                  order.status === s ? `${STATUS_STYLE[s].on} shadow-sm` : 'text-slate-600 hover:bg-white hover:text-slate-950'
                }`}
              >
                {SHORT[s]}
              </button>
            ))}
          </div>
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
          ) : (
            order.status_at && (
              <span className="text-[11px] text-slate-500">
                {STATUS_LABEL[order.status]} · {timeFmt.format(new Date(order.status_at))}
                {order.status_by ? ` · ${order.status_by.split('@')[0]}` : ''}
              </span>
            )
          )}
          {onNota && (
            <button
              type="button"
              onClick={onNota}
              className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" /> Buat nota
            </button>
          )}
        </div>
      </div>
    </li>
  );
};

const monthFmt = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const PAGE = 12;

/** Seluruh order dari Google Form (menu Smart Messenger → Order masuk). */
export const OrderInbox: React.FC<{ onNota?: (o: MessengerOrder) => void }> = ({ onNota }) => {
  const { session, auth } = useAdmin();
  const orders = useOrders();
  const notas = useNotas();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [filter, setFilter] = useState<Filter>('belum');
  const [limit, setLimit] = useState(PAGE);
  const [month, setMonth] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<Record<number, OrderStatus>>({});
  const today = todayInJakarta();

  const all = useMemo(() => (orders ?? []).map((o) => (optimistic[o.id] ? { ...o, status: optimistic[o.id] } : o)), [orders, optimistic]);
  const months = useMemo(() => [...new Set(all.map(orderMonth))].sort().reverse(), [all]);
  const list = useMemo(() => all.filter((o) => (!month || orderMonth(o) === month) && matchesOrder(o, query)), [all, month, query]);
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { belum: 0, proses: 0, selesai: 0, semua: list.length };
    for (const o of list) c[o.status]++;
    return c;
  }, [list]);
  const shown = sortOrders(filter === 'semua' ? list : list.filter((o) => o.status === filter));
  const visible = shown.slice(0, limit);
  const todayCount = all.filter((o) => o.status !== 'selesai' && o.work_date === today).length;

  const change = async (o: MessengerOrder, s: OrderStatus) => {
    setBusy(o.id);
    setError(null);
    setOptimistic((m) => ({ ...m, [o.id]: s }));
    try {
      await setOrderStatus(o.id, s, session?.email ?? '', auth);
      await refreshOrders();
    } catch {
      setError('Status gagal disimpan. Coba lagi.');
    } finally {
      setOptimistic((m) => {
        const n = { ...m };
        delete n[o.id];
        return n;
      });
      setBusy(null);
    }
  };

  const tabs: Filter[] = ['belum', 'proses', 'selesai', 'semua'];

  /** Rekap PDF untuk HRD: daftar yang sedang tampil (saringan status, bulan & kata kunci) + KM & biaya dari nota. */
  const downloadRekap = async () => {
    setPdfBusy(true);
    setError(null);
    try {
      const monthText = month ? monthFmt.format(new Date(`${month}-01T00:00:00Z`)) : 'Semua bulan';
      const statusText = filter === 'semua' ? 'Semua status' : STATUS_LABEL[filter];
      const subtitle = [monthText, statusText, query.trim() ? `Kata kunci "${query.trim()}"` : ''].filter(Boolean).join(' · ');
      const bytes = await buildOrderRekapPdf(rekapRows(shown, latestNotaByOrder(notas ?? [])), {
        subtitle,
        printedAt: timeFmt.format(new Date())
      });
      const name = `Rekap Order Smart Messenger ${monthText}${filter === 'semua' ? '' : ` ${statusText}`}.pdf`.replace(/[\\/:*?"<>|]/g, ' ');
      downloadBytes(bytes, name, 'application/pdf');
    } catch {
      setError('Rekap PDF gagal dibuat. Coba lagi.');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-3xl bg-amber-50 p-4 text-slate-900 ring-1 ring-amber-200 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-400 text-slate-950">
          <Inbox className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:basis-auto">
          <h2 className="text-lg font-bold">Order masuk</h2>
          <p className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Dari Form Order Smart Messenger · diperbarui otomatis
          </p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 text-center sm:flex sm:w-auto">
          <div className="rounded-2xl bg-white px-3 py-1.5 ring-1 ring-amber-200">
            <p className="text-lg font-bold leading-tight text-red-600">{all.filter((o) => o.status === 'belum').length}</p>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">Belum</p>
          </div>
          <div className="rounded-2xl bg-white px-3 py-1.5 ring-1 ring-amber-200">
            <p className="text-lg font-bold leading-tight text-amber-600">{all.filter((o) => o.status === 'proses').length}</p>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">Proses</p>
          </div>
          <div className="rounded-2xl bg-white px-3 py-1.5 ring-1 ring-amber-200">
            <p className="text-lg font-bold leading-tight text-slate-950">{todayCount}</p>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">Hari ini</p>
          </div>
        </div>
      </div>

      <div role="tablist" aria-label="Saring order" className="mt-4 flex gap-1.5 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={filter === t}
            onClick={() => {
              setFilter(t);
              setLimit(PAGE);
            }}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              filter === t ? 'bg-slate-950 text-white' : 'bg-white text-slate-700 ring-1 ring-amber-200 hover:text-slate-950'
            }`}
          >
            {t !== 'semua' && <span className={`h-2 w-2 rounded-full ${STATUS_STYLE[t].dot}`} />}
            {t === 'semua' ? 'Semua' : STATUS_LABEL[t]}
            <span className={`rounded-full px-1.5 ${filter === t ? 'bg-white/20' : 'bg-amber-100'}`}>{counts[t]}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Cari order</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Cari nama agen, unit, alamat, tugas…"
            className="w-full rounded-xl bg-white py-2 pl-9 pr-3 text-sm text-slate-900 ring-1 ring-amber-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </label>
        <label>
          <span className="sr-only">Bulan</span>
          <select
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setLimit(PAGE);
            }}
            className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-800 ring-1 ring-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="">Semua bulan ({all.length})</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthFmt.format(new Date(`${m}-01T00:00:00Z`))} ({all.filter((o) => orderMonth(o) === m).length})
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={pdfBusy || shown.length === 0 || notas === null}
          onClick={() => void downloadRekap()}
          title="Rekap order yang sedang tampil (status, bulan & pencarian) beserta KM dan biaya nota"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
          Unduh rekap PDF ({shown.length})
        </button>
      </div>

      {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

      {orders === null ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat order…
        </p>
      ) : shown.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-amber-200">
          {query || month ? 'Tidak ada order yang cocok.' : filter === 'belum' ? 'Semua order sudah dikerjakan.' : 'Belum ada order di sini.'}
        </p>
      ) : (
        <>
          <ul className="mt-4 grid gap-3 text-slate-900 md:grid-cols-2">
            {visible.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                today={today}
                busy={busy === o.id}
                onStatus={(s) => void change(o, s)}
                onNota={onNota ? () => onNota(o) : undefined}
              />
            ))}
          </ul>
          {shown.length > visible.length && (
            <button
              type="button"
              onClick={() => setLimit((n) => n + PAGE * 2)}
              className="mt-3 w-full cursor-pointer rounded-xl bg-white py-2 text-sm font-semibold text-slate-800 ring-1 ring-amber-200 hover:bg-amber-100"
            >
              Tampilkan lebih banyak ({visible.length} dari {shown.length})
            </button>
          )}
        </>
      )}
    </div>
  );
};

