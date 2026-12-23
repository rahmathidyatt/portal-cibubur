import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAdmin } from '../../hooks/useAdmin';
import { SHIRT_COLORS } from './engine';
import type { AvatarStyle } from './presence';
import { getMyPresence, saveProfile, type PresenceProfile } from './presenceStore';
import type { Zona } from './time';

const input =
  'w-full rounded-lg border-0 px-3 py-2 text-sm text-slate-900 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400';

const STYLES: { id: AvatarStyle; label: string }[] = [
  { id: 'pendek', label: 'Rambut pendek' },
  { id: 'panjang', label: 'Rambut panjang' },
  { id: 'hijab', label: 'Hijab' }
];

/** Profil kantor: dipakai halaman Kantor (nama, kota & jam lokal, opt-in mushola, tampilan avatar). */
export const ProfilKantorDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { session, auth } = useAdmin();
  const email = session?.email ?? '';
  const [form, setForm] = useState<PresenceProfile>({
    display_name: '',
    city: '',
    tz: 'WIB',
    sholat_optin: false,
    avatar_style: 'pendek',
    shirt_color: SHIRT_COLORS[0]
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open || !email) return;
    setMsg(null);
    void getMyPresence(email, auth)
      .then((row) => {
        if (!row) return;
        setForm({
          display_name: row.display_name ?? '',
          city: row.city ?? '',
          tz: row.tz ?? 'WIB',
          sholat_optin: !!row.sholat_optin,
          avatar_style: row.avatar_style ?? 'pendek',
          shirt_color: row.shirt_color ?? SHIRT_COLORS[0]
        });
      })
      .catch(() => undefined);
  }, [open, email, auth]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await saveProfile(
        email,
        { ...form, display_name: form.display_name?.trim() || null, city: form.city?.trim() || null },
        auth
      );
      setMsg({ ok: true, text: 'Profil kantor disimpan.' });
    } catch {
      setMsg({ ok: false, text: 'Profil gagal disimpan. Coba lagi.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="profil-kantor-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="profil-kantor-title" className="text-base font-bold text-slate-950">
              Profil kantor
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">{email}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 text-slate-500 hover:text-slate-950 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Nama tampilan
          <input
            className={`${input} mt-1`}
            maxLength={24}
            value={form.display_name ?? ''}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
            placeholder="mis. Brigita"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Kota kantor
          <input
            className={`${input} mt-1`}
            maxLength={40}
            value={form.city ?? ''}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            placeholder="mis. Bogor"
          />
          <span className="mt-1 block font-normal text-slate-500">Dipakai untuk jadwal sholat. Isi nama kota/kabupaten.</span>
        </label>
        <fieldset>
          <legend className="text-xs font-semibold text-slate-700">Zona waktu</legend>
          <div className="mt-1 flex gap-1.5">
            {(['WIB', 'WITA', 'WIT'] as Zona[]).map((z) => (
              <button
                key={z}
                type="button"
                aria-pressed={form.tz === z}
                onClick={() => setForm({ ...form, tz: z })}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold cursor-pointer ${
                  form.tz === z ? 'bg-slate-950 text-white' : 'bg-stone-50 text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {z}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-xs font-semibold text-slate-700">Tampilan avatar</legend>
          <div className="mt-1 flex gap-1.5">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={form.avatar_style === s.id}
                onClick={() => setForm({ ...form, avatar_style: s.id })}
                className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold cursor-pointer ${
                  form.avatar_style === s.id ? 'bg-slate-950 text-white' : 'bg-stone-50 text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={form.avatar_style === 'hijab' ? 'Warna hijab' : 'Warna baju'}>
            {SHIRT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={form.shirt_color === c}
                aria-label={c}
                onClick={() => setForm({ ...form, shirt_color: c })}
                style={{ background: c }}
                className={`h-6 w-6 rounded-md cursor-pointer ${form.shirt_color === c ? 'ring-2 ring-slate-950 ring-offset-2' : 'ring-1 ring-black/10'}`}
              />
            ))}
          </div>
          <span className="mt-1 block text-xs text-slate-500">{form.avatar_style === 'hijab' ? 'Warna hijab' : 'Warna baju'}</span>
        </fieldset>
        <label className="flex items-start gap-2 text-sm text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={!!form.sholat_optin}
            onChange={(e) => setForm({ ...form, sholat_optin: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-amber-500"
          />
          Tampilkan saya ke mushola saat waktu sholat
        </label>

        {msg && <p className={`text-xs font-semibold ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.text}</p>}
        <button
          type="submit"
          disabled={busy || !email}
          className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-500 disabled:opacity-50 cursor-pointer"
        >
          {busy ? 'Menyimpan…' : 'Simpan profil'}
        </button>
      </form>
    </div>
  );
};
