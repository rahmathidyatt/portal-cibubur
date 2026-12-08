import React, { useCallback, useEffect, useState } from 'react';
import { MessageCircle, Phone, Copy, Check, Camera, Headset, Pencil, Plus } from 'lucide-react';
import { buildWhatsAppChatUrl } from '../utils/hubLogic';
import { useAdmin } from '../hooks/useAdmin';
import { useIsSuperAdmin } from '../features/kantor/superAdmin';
import { useLang } from '../i18n/lang';
import {
  DEFAULT_CONTACTS,
  deleteContact,
  listContacts,
  photoToDataUrl,
  saveContact,
  setContactPhoto,
  validateContact,
  type ContactInput,
  type ContactKind,
  type OfficeContact
} from '../services/contactStore';
import { ConfirmCancelButton } from './ConfirmCancelButton';
import { SectionHeading } from './SectionHeading';

/** Inisial dari nama panggilan dalam kurung, mis. "Rahmat Hidayat (Amat)" → "A". */
const initialOf = (name: string) => (/\(([^)]+)\)/.exec(name)?.[1] ?? name).trim().charAt(0).toUpperCase();

const inputClass =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400';
const linkBtn = 'inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-950 cursor-pointer';

/** Kontak di beranda: Tim Inti (dengan foto) + Contact Support. Super admin bisa menambah, mengedit, menghapus. */
export const StaffWhatsAppDirectory: React.FC = () => {
  const { auth } = useAdmin();
  const superAdmin = useIsSuperAdmin() === true;
  const { lang } = useLang();
  const en = lang === 'en';
  const [contacts, setContacts] = useState<OfficeContact[]>(DEFAULT_CONTACTS);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Formulir: kind = tambah baru; contact = edit. */
  const [form, setForm] = useState<{ kind: ContactKind; contact: OfficeContact | null } | null>(null);

  const load = useCallback(async () => {
    try {
      setContacts(await listContacts());
    } catch {
      setContacts(DEFAULT_CONTACTS);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (id: string, fn: () => Promise<void>, fail: string) => {
    setBusyId(id);
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : fail);
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyNumber = (id: string, phone: string) => {
    navigator.clipboard?.writeText(phone).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const team = contacts.filter((c) => c.kind === 'tim');
  const support = contacts.filter((c) => c.kind === 'support');

  const adminRow = (c: OfficeContact) =>
    superAdmin && (
      <div className="flex items-center gap-3 border-t border-slate-200/70 pt-2">
        <button type="button" onClick={() => setForm({ kind: c.kind, contact: c })} className={linkBtn}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </button>
        <ConfirmCancelButton
          label="Hapus"
          confirmLabel="Hapus kontak"
          onConfirm={() => run(c.id, () => deleteContact(c.id, auth, superAdmin), 'Gagal menghapus kontak.')}
        />
      </div>
    );

  const actions = (c: OfficeContact, label: string) => {
    const isCopied = copiedId === c.id;
    return (
      <>
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 font-mono text-[13px] text-slate-700">
            <Phone className="w-3.5 h-3.5 text-slate-400" />
            {c.phoneDisplay}
          </span>
          <button type="button" onClick={() => handleCopyNumber(c.id, c.phoneDisplay)} aria-label={`Salin nomor ${label}`} className={linkBtn}>
            {isCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Salin
              </>
            )}
          </button>
        </div>
        <a
          href={buildWhatsAppChatUrl(c.whatsappNumber, c.defaultMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-900 bg-white ring-1 ring-slate-300 hover:bg-slate-950 hover:text-white hover:ring-slate-950 rounded-lg transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
          Chat WhatsApp
        </a>
      </>
    );
  };

  const addButton = (kind: ContactKind, text: string) =>
    superAdmin &&
    form === null && (
      <button
        type="button"
        onClick={() => setForm({ kind, contact: null })}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        {text}
      </button>
    );

  const formFor = (kind: ContactKind) =>
    superAdmin &&
    form?.kind === kind && (
      <ContactForm
        key={form.contact?.id ?? `baru-${kind}`}
        kind={kind}
        editing={form.contact}
        onCancel={() => setForm(null)}
        onSave={async (input) => {
          await saveContact(form.contact?.id ?? null, input, contacts, auth, superAdmin);
          setForm(null);
          await load();
        }}
      />
    );

  return (
    <section id="kontak-staf" className="scroll-mt-20 py-12 sm:py-16 border-b border-white/70">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <SectionHeading overline="Kontak staf kantor" title="Tim Inti" action={addButton('tim', 'Tambah staf')} />
        {error && <p className="mt-4 text-center text-xs font-semibold text-red-700">{error}</p>}
        {formFor('tim')}

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {team.map((contact) => {
            const photo = contact.photoUrl;
            const busy = busyId === contact.id;
            return (
              <article key={contact.id} className="glass-card rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="group relative h-16 w-16 shrink-0">
                    <div className="h-16 w-16 rounded-full ring-2 ring-amber-300 transition-all duration-300 ease-out group-hover:scale-[1.18] group-hover:ring-4 group-hover:ring-amber-400 group-hover:shadow-[0_10px_28px_-6px_rgba(245,158,11,0.65)] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                      {photo ? (
                        <img src={photo} alt={`Foto ${contact.name}`} className="h-16 w-16 rounded-full object-cover" />
                      ) : (
                        <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-amber-100 text-xl font-extrabold text-amber-800">
                          {initialOf(contact.name)}
                        </span>
                      )}
                    </div>
                    {superAdmin && (
                      <label
                        title={photo ? 'Ganti foto' : 'Unggah foto'}
                        className="absolute -bottom-1 -right-1 z-10 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-slate-950 text-white ring-2 ring-white hover:bg-slate-800"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <input
                          type="file"
                          accept="image/*"
                          aria-label={`Foto ${contact.name}`}
                          className="sr-only"
                          disabled={busy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f)
                              void run(
                                contact.id,
                                async () => setContactPhoto(contact.id, await photoToDataUrl(f), auth, superAdmin),
                                'Foto gagal disimpan.'
                              );
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                      <span translate="no" className="notranslate">{en ? contact.titleEn : contact.title}</span>
                    </p>
                    <h3 translate="no" className="notranslate mt-1 text-base font-bold text-slate-950">{contact.name}</h3>
                    {busy && <p className="text-[11px] font-semibold text-amber-700">Menyimpan…</p>}
                    {superAdmin && photo && !busy && (
                      <ConfirmCancelButton
                        label="Hapus foto"
                        confirmLabel="Hapus foto"
                        onConfirm={() => run(contact.id, () => setContactPhoto(contact.id, null, auth, superAdmin), 'Foto gagal dihapus.')}
                      />
                    )}
                  </div>
                </div>
                {actions(contact, contact.name)}
                {adminRow(contact)}
              </article>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.12em] text-slate-950">
            <Headset className="h-4 w-4 text-amber-600" aria-hidden="true" />
            Contact Support
          </h3>
          {addButton('support', 'Tambah kontak')}
        </div>
        {formFor('support')}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {support.map((c) => (
            <article key={c.id} className="glass-card rounded-2xl p-5 flex flex-col gap-3">
              <div translate="no" className="notranslate">
                <h4 className="text-base font-bold text-slate-950">{en ? c.titleEn : c.title}</h4>
                <p className="mt-0.5 text-xs leading-snug text-slate-500">{en ? c.scopeEn : c.scope}</p>
              </div>
              {actions(c, c.title)}
              {adminRow(c)}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

const ContactForm: React.FC<{
  kind: ContactKind;
  editing: OfficeContact | null;
  onSave: (input: ContactInput) => Promise<void>;
  onCancel: () => void;
}> = ({ kind, editing, onSave, onCancel }) => {
  const [v, setV] = useState<ContactInput>({
    kind,
    title: editing?.title ?? '',
    titleEn: editing?.titleEn ?? '',
    name: editing?.name ?? '',
    scope: editing?.scope ?? '',
    scopeEn: editing?.scopeEn ?? '',
    phoneDisplay: editing?.phoneDisplay ?? '',
    defaultMessage: editing?.defaultMessage ?? ''
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof ContactInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  const tim = kind === 'tim';

  return (
    <form
      data-admin-area
      onSubmit={async (e) => {
        e.preventDefault();
        const invalid = validateContact(v);
        if (invalid) return setError(invalid);
        setBusy(true);
        setError(null);
        try {
          await onSave(v);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Gagal menyimpan kontak.');
        } finally {
          setBusy(false);
        }
      }}
      className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-4 sm:grid-cols-2"
    >
      <p className="text-sm font-bold text-slate-900 sm:col-span-2">
        {editing ? `Edit kontak · ${tim ? editing.name : editing.title}` : tim ? 'Tambah staf Tim Inti' : 'Tambah Contact Support'}
      </p>
      {tim && <input aria-label="Nama staf" className={`${inputClass} sm:col-span-2`} value={v.name} maxLength={80} onChange={set('name')} placeholder="Nama staf, mis. Rahmat Hidayat (Amat)" />}
      <input aria-label={tim ? 'Divisi' : 'Nama tim'} className={inputClass} value={v.title} maxLength={60} onChange={set('title')} placeholder={tim ? 'Divisi, mis. OPERASIONAL' : 'Nama tim, mis. Tim Finance'} />
      <input aria-label={tim ? 'Divisi (bahasa Inggris)' : 'Nama tim (bahasa Inggris)'} className={inputClass} value={v.titleEn} maxLength={60} onChange={set('titleEn')} placeholder={tim ? 'Bahasa Inggris, mis. OPERATIONS' : 'Bahasa Inggris, mis. Finance Team'} />
      {!tim && (
        <>
          <input aria-label="Cakupan layanan" className={inputClass} value={v.scope} maxLength={120} onChange={set('scope')} placeholder="Cakupan, mis. UTJ, Komisi & MOU" />
          <input aria-label="Cakupan layanan (bahasa Inggris)" className={inputClass} value={v.scopeEn} maxLength={120} onChange={set('scopeEn')} placeholder="Bahasa Inggris, mis. Commission & MOU" />
        </>
      )}
      <input aria-label="Nomor WhatsApp" inputMode="tel" className={`${inputClass} sm:col-span-2`} value={v.phoneDisplay} maxLength={24} onChange={set('phoneDisplay')} placeholder="Nomor WhatsApp, mis. +62 812-3456-7890" />
      <textarea aria-label="Pesan pembuka WhatsApp" className={`${inputClass} sm:col-span-2`} rows={2} value={v.defaultMessage} maxLength={400} onChange={set('defaultMessage')} placeholder="Pesan pembuka saat tombol Chat WhatsApp ditekan (boleh kosong)" />
      <div className="flex items-center justify-between gap-3 sm:col-span-2">
        {error ? <p className="text-xs font-semibold text-red-700">{error}</p> : <span />}
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={onCancel} className="px-3 py-2 text-xs font-bold text-slate-600 hover:text-slate-950 cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={busy} className="px-3.5 py-2 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg disabled:opacity-60 cursor-pointer">
            {busy ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      </div>
    </form>
  );
};

