import React, { useState } from 'react';
import { Link2, Loader2 } from 'lucide-react';
import { useAdmin } from '../../hooks/useAdmin';
import { fetchAgentProfile, isAgentLink, type AgentProfile } from './agentProfile';

/** "https://www.brighton.co.id/nama/" → "brighton.co.id/nama" (alamat web yang ditulis di stiker). */
export function shortAgentLink(raw: string): string {
  const u = new URL(raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`);
  return `brighton.co.id${u.pathname.replace(/\/+$/, '')}`;
}

/** Kotak "Link profil agen" + tombol Isi otomatis (dipakai Flyer Agen, Surat Layanan & Stiker Nama). */
export const AgentLinkFill: React.FC<{ onFill: (p: AgentProfile, link: string) => Promise<void> | void }> = ({ onFill }) => {
  const { auth } = useAdmin();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const p = await fetchAgentProfile(url, auth);
      await onFill(p, shortAgentLink(url));
      const missing = [!p.photo && 'foto', !p.qr && 'barcode', !p.phone && 'nomor HP'].filter(Boolean);
      setMsg({
        ok: true,
        text: `Data ${p.name} (${p.code}) terisi.${missing.length ? ` Belum ada ${missing.join(', ')} di profilnya, silakan isi manual.` : ''} Periksa lagi sebelum mengunduh.`
      });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-5 rounded-xl bg-amber-50/70 p-3 ring-1 ring-amber-200">
      <label className="block text-xs font-semibold text-slate-700" htmlFor="agent-link">
        Link profil agen (isi otomatis)
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="agent-link"
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && isAgentLink(url) && !busy && void run()}
          placeholder="https://www.brighton.co.id/namaagen"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
        <button
          type="button"
          disabled={!isAgentLink(url) || busy}
          onClick={() => void run()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} Isi otomatis
        </button>
      </div>
      {msg && <p className={`mt-2 text-xs ${msg.ok ? 'text-emerald-800' : 'text-red-700'}`}>{msg.text}</p>}
    </div>
  );
};
