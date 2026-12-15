import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Loader2, UserPlus } from 'lucide-react';
import { useAdmin } from '../../hooks/useAdmin';
import { ConfirmCancelButton } from '../../components/ConfirmCancelButton';
import { useIsSuperAdmin } from './superAdmin';
import {
  createStaff,
  generatePassword,
  listStaff,
  ROLE_LABEL,
  setStaffOffice,
  setStaffRole,
  updateStaff,
  type StaffAccount,
  type StaffAction,
  type StaffRole
} from './staffStore';
import { MAIN_OFFICE } from '../office/office';
import { createOffice, useMyOffice } from '../office/officeStore';

const NEW_OFFICE = '__baru__';

const card = 'rounded-2xl bg-white p-5 ring-1 ring-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]';
const input =
  'w-full rounded-lg border-0 px-3 py-2 text-sm text-slate-900 ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400';
const btn = 'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Belum pernah';

/** Pesan siap kirim ke staf berisi alamat portal, email, dan kata sandi sementara. */
function credentialText(email: string, password: string, officeName: string, main: boolean): string {
  return main
    ? `Akun admin Portal HUB Cibubur\nAlamat: ${window.location.origin}\nEmail: ${email}\nKata sandi sementara: ${password}\n\nMasuk lewat tombol "Masuk staf" di bagian bawah halaman.`
    : `Akun admin portal ${officeName}\nAlamat login: ${window.location.origin}/login\nEmail: ${email}\nKata sandi sementara: ${password}`;
}

export const KelolaStafPage: React.FC = () => {
  const { auth } = useAdmin();
  const superAdmin = useIsSuperAdmin();
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(() => generatePassword());
  const [role, setRole] = useState<StaffRole>('staf');
  // Kantor akun baru: pilih dari daftar, atau tambah kantor baru (mencegah salah ketik yang memisahkan data).
  const officeInfo = useMyOffice();
  const offices = officeInfo?.offices.length ? officeInfo.offices : [{ id: MAIN_OFFICE, name: 'Brighton HUB Cibubur' }];
  const [office, setOffice] = useState<string>(MAIN_OFFICE);
  const [newOffice, setNewOffice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [credential, setCredential] = useState<{ email: string; password: string; reset: boolean; office: string; officeName: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      setStaff(await listStaff(auth));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Daftar staf gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [auth]);

  useEffect(() => {
    if (superAdmin) void load();
  }, [superAdmin, load]);

  if (superAdmin === null) return <section className="min-h-[60vh] bg-stone-50" aria-busy="true" />;
  if (!superAdmin) {
    return (
      <section className="min-h-[60vh] bg-stone-50 py-12">
        <div className="mx-auto max-w-[1140px] px-4 sm:px-6">
          <p className="rounded-xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200">Halaman Kelola staf khusus super admin.</p>
        </div>
      </section>
    );
  }

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Permintaan gagal.');
    } finally {
      setBusy(null);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = email.trim().toLowerCase();
    void run('create', async () => {
      let officeId = office;
      if (office === NEW_OFFICE) {
        if (newOffice.trim().length < 2) throw new Error('Isi nama kantor baru.');
        officeId = await createOffice(newOffice.trim(), auth);
      }
      // Kantor selain Cibubur belum memakai menu Smart Messenger, jadi perannya selalu Staf.
      const officeRole = officeId === MAIN_OFFICE ? role : 'staf';
      await createStaff(target, password, auth, officeRole, officeId);
      const officeName = office === NEW_OFFICE ? newOffice.trim() : (offices.find((o) => o.id === officeId)?.name ?? officeId);
      setCredential({ email: target, password, reset: false, office: officeId, officeName });
      setCopied(false);
      setEmail('');
      setPassword(generatePassword());
      setRole('staf');
      setOffice(officeId);
      setNewOffice('');
    });
  };

  const act = (s: StaffAccount, action: StaffAction) =>
    run(`${s.id}:${action}`, async () => {
      if (action === 'reset_password') {
        const pw = generatePassword();
        await updateStaff(s.id, action, auth, pw);
        setCredential({ email: s.email, password: pw, reset: true, office: s.office, officeName: s.office_name });
        setCopied(false);
      } else await updateStaff(s.id, action, auth);
    });

  const copy = async () => {
    if (!credential) return;
    try {
      await navigator.clipboard.writeText(
        credentialText(credential.email, credential.password, credential.officeName, credential.office === MAIN_OFFICE)
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="min-h-[70vh] bg-stone-50 py-8 sm:py-10">
      <div className="mx-auto max-w-[1140px] px-4 sm:px-6">
        <p className="text-xs text-slate-500">Ringkasan</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Kelola staf</h1>
        <p className="mt-1 text-sm text-slate-600">Daftarkan akun admin untuk staf (operasional, finance, messenger) dan kelola aksesnya.</p>

        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>}

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-12">
          <form onSubmit={submit} className={`${card} space-y-3 lg:col-span-5`}>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-950">
              <UserPlus className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Daftarkan staf
            </h2>
            <label className="block text-xs font-semibold text-slate-700">
              Email staf
              <input type="email" required className={`${input} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@domain.com" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Kata sandi sementara
              <span className="mt-1 flex gap-2">
                <input className={`${input} font-mono`} minLength={8} maxLength={72} required value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setPassword(generatePassword())} className={`${btn} shrink-0 bg-white text-slate-700 ring-1 ring-slate-300 hover:ring-amber-400`}>
                  Acak
                </button>
              </span>
              <span className="mt-1 block font-normal text-slate-500">Minimal 8 karakter. Berikan ke staf setelah akun dibuat.</span>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Kantor
              <select className={`${input} mt-1 bg-white`} value={office} onChange={(e) => setOffice(e.target.value)}>
                {offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
                <option value={NEW_OFFICE}>+ Tambah kantor baru…</option>
              </select>
              {office === NEW_OFFICE && (
                <input
                  className={`${input} mt-2`}
                  value={newOffice}
                  maxLength={80}
                  onChange={(e) => setNewOffice(e.target.value)}
                  placeholder="mis. Brighton HUB Harapan Indah"
                />
              )}
              <span className="mt-1 block font-normal text-slate-500">
                Staf hanya melihat data kantornya. Kantor selain Cibubur masuk lewat {window.location.origin}/login.
              </span>
            </label>
            {office === MAIN_OFFICE && (
              <label className="block text-xs font-semibold text-slate-700">
                Peran
                <select className={`${input} mt-1 bg-white`} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
                  {(Object.keys(ROLE_LABEL) as StaffRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block font-normal text-slate-500">Operasional & finance pakai Staf. Messenger langsung masuk ke Nota Smart Messenger tanpa menu lain.</span>
              </label>
            )}
            <button type="submit" disabled={busy !== null || !email.trim() || password.length < 8} className={`${btn} w-full bg-slate-950 text-white hover:bg-slate-800`}>
              {busy === 'create' ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Daftarkan
            </button>

            {credential && (
              <div className="rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-300">
                <p className="font-semibold text-slate-900">{credential.reset ? 'Kata sandi baru' : 'Akun dibuat'} untuk {credential.email}</p>
                <p className="mt-1 font-mono text-slate-800">Kata sandi: {credential.password}</p>
                <p className="mt-1 text-xs text-slate-600">Kata sandi ini hanya tampil sekali. Salin lalu kirim ke staf.</p>
                <button type="button" onClick={() => void copy()} className={`${btn} mt-2 bg-white text-slate-800 ring-1 ring-slate-300 hover:ring-amber-400`}>
                  <Copy className="h-4 w-4" /> {copied ? 'Tersalin' : 'Salin pesan untuk staf'}
                </button>
              </div>
            )}
          </form>

          <div className={`${card} lg:col-span-7`}>
            <h2 className="text-base font-bold text-slate-950">Akun admin ({staff.length})</h2>
            {loading ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
                {staff.map((s) => {
                  const locked = s.me || s.super_admin;
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-900">{s.email}</span>
                        <span className="block truncate text-xs font-semibold text-slate-600">{s.office_name}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          {s.me && <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800">Anda</span>}
                          {s.super_admin && <span className="rounded bg-slate-900 px-1.5 py-0.5 font-bold text-white">Super admin</span>}
                          {s.role === 'messenger' && <span className="rounded bg-orange-100 px-1.5 py-0.5 font-bold text-orange-800">Messenger</span>}
                          {s.disabled ? (
                            <span className="rounded bg-red-50 px-1.5 py-0.5 font-bold text-red-700">Nonaktif</span>
                          ) : (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">Aktif</span>
                          )}
                          <span>Login terakhir: {fmt(s.last_sign_in_at)}</span>
                        </span>
                      </span>
                      {!locked && (
                        <span className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label={`Kantor ${s.email}`}
                            disabled={busy !== null}
                            value={s.office}
                            onChange={(e) => void run(`${s.id}:office`, () => setStaffOffice(s.id, e.target.value, auth))}
                            className="max-w-[11rem] cursor-pointer rounded-lg bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 hover:ring-amber-400"
                          >
                            {offices.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`Peran ${s.email}`}
                            disabled={busy !== null}
                            value={s.role}
                            onChange={(e) => void run(`${s.id}:role`, () => setStaffRole(s.id, e.target.value as StaffRole, auth))}
                            className="cursor-pointer rounded-lg bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 hover:ring-amber-400"
                          >
                            <option value="staf">Staf</option>
                            <option value="messenger">Messenger</option>
                          </select>
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => void act(s, 'reset_password')}
                            className={`${btn} bg-white px-2.5 py-1.5 text-xs text-slate-700 ring-1 ring-slate-300 hover:ring-amber-400`}
                          >
                            <KeyRound className="h-3.5 w-3.5" /> Reset sandi
                          </button>
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => void act(s, s.disabled ? 'enable' : 'disable')}
                            className={`${btn} bg-white px-2.5 py-1.5 text-xs text-slate-700 ring-1 ring-slate-300 hover:ring-amber-400`}
                          >
                            {s.disabled ? 'Aktifkan' : 'Nonaktifkan'}
                          </button>
                          <ConfirmCancelButton label="Hapus" confirmLabel="Ya, hapus akun" onConfirm={() => act(s, 'delete')} />
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Nonaktifkan = staf tidak bisa masuk, data tetap. Hapus = akun login dihapus (data portal yang pernah ia buat tidak ikut terhapus).
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
