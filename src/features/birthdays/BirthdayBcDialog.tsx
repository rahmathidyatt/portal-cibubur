import React, { useEffect, useState } from 'react';
import { Copy, Download, Loader2, MessagesSquare, Send, X } from 'lucide-react';
import { openBrightonChat } from '../../utils/brightonChat';
import { useAdmin } from '../../hooks/useAdmin';
import { getBirthdayPhotoStore } from '../../services/birthdayPhotoStore';
import { getBirthdayWish } from '../../services/settingsStore';
import { todayInJakarta } from '../../utils/schedule';
import type { AgentBirthday } from './birthdays';
import { bcCaption, cardDate, shortName } from './birthdayBc';
import { loadCardFonts, renderBirthdayCard } from './birthdayCard';

/** Kecilkan foto unggahan ke JPEG (sisi terpanjang ≤ 1000 px) sebelum disimpan. */
export async function photoToJpeg(file: File, max = 1000): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * k);
  c.height = Math.round(bitmap.height * k);
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Foto gagal diproses.'))), 'image/jpeg', 0.9));
}

const btn =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

/** Jendela BC ulang tahun: kartu otomatis + caption English, lalu bagikan ke grup WhatsApp. */
export const BirthdayBcDialog: React.FC<{ agent: AgentBirthday; onClose: () => void }> = ({ agent, onClose }) => {
  const { auth } = useAdmin();
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let url = '';
    (async () => {
      try {
        const [photoBlob, wish] = await Promise.all([getBirthdayPhotoStore().get(agent.code, auth), getBirthdayWish(auth)]);
        await loadCardFonts();
        const photo = await createImageBitmap(photoBlob);
        const canvas = renderBirthdayCard({ photo, name: shortName(agent.name), date: cardDate(todayInJakarta()), wish: wish.en });
        const blob: Blob = await new Promise((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Kartu gagal dibuat.'))), 'image/png')
        );
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
        setCaption(bcCaption(agent.name, wish.en));
      } catch {
        if (alive) setError(`Foto ${shortName(agent.name)} belum diunggah. Unggah fotonya dulu di daftar ulang tahun.`);
      }
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [agent, auth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const fileName = `Happy-Birthday-${agent.code}.png`;

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      return true;
    } catch {
      return false;
    }
  };

  const downloadCard = () => {
    if (!card) return;
    const a = document.createElement('a');
    a.href = card.url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const share = async () => {
    if (!card) return;
    setNote(null);
    const copied = await copyCaption(); // cadangan bila caption tidak ikut terkirim
    const file = new File([card.blob], fileName, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: caption });
        setNote('Pilih grup di WhatsApp, ketik @ untuk tag yang berulang tahun, lalu kirim.');
      } catch {
        /* dibatalkan */
      }
    } else {
      downloadCard();
      setNote(
        copied
          ? 'Gambar diunduh & caption tersalin. Buka grup di WhatsApp Web, tempel gambar & caption, lalu tag yang berulang tahun.'
          : 'Gambar diunduh. Salin caption di atas, lalu kirim ke grup WhatsApp.'
      );
    }
  };

  /** Brighton Chat: gambar diunduh & caption disalin, lalu Brighton Chat dibuka untuk ditempel di grup. */
  const toBrightonChat = async () => {
    if (!card) return;
    downloadCard();
    const copied = await openBrightonChat(caption);
    setNote(
      copied
        ? 'Gambar diunduh & caption tersalin. Di Brighton Chat, buka grup tujuan, lampirkan gambar, tempel caption, lalu kirim.'
        : 'Gambar diunduh. Salin caption di atas, lalu kirim bersama gambar di Brighton Chat.'
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`BC ulang tahun ${shortName(agent.name)}`}
        className="max-h-[100dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-950">BC ulang tahun · {agent.name}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-8 w-8 place-items-center rounded-full hover:bg-slate-100 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>
        ) : !card ? (
          <p className="mt-6 flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Membuat kartu…
          </p>
        ) : (
          <>
            <img src={card.url} alt={`Kartu ulang tahun ${agent.name}`} className="mt-4 w-full rounded-xl ring-1 ring-slate-200" />
            <label className="mt-4 block text-sm">
              <span className="font-semibold text-slate-800">Caption (English)</span>
              <textarea
                rows={6}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="mt-1 w-full rounded-lg border-0 px-3 py-2 text-sm ring-1 ring-slate-300 focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void share()} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
                <Send className="h-4 w-4" /> Bagikan ke WhatsApp
              </button>
              <button type="button" onClick={() => void toBrightonChat()} className={`${btn} bg-slate-950 text-white hover:bg-slate-800`}>
                <MessagesSquare className="h-4 w-4" /> Brighton Chat
              </button>
              <button type="button" onClick={downloadCard} className={`${btn} bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50`}>
                <Download className="h-4 w-4" /> Unduh gambar
              </button>
              <button
                type="button"
                onClick={() => void copyCaption().then((ok) => setNote(ok ? 'Caption tersalin.' : 'Caption gagal disalin, salin manual dari kotak di atas.'))}
                className={`${btn} bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50`}
              >
                <Copy className="h-4 w-4" /> Salin caption
              </button>
            </div>
            {note && <p className="mt-3 text-sm text-emerald-700">{note}</p>}
            <p className="mt-2 text-xs text-slate-500">
              Tag (@) dipilih langsung di WhatsApp atau Brighton Chat supaya yang berulang tahun mendapat notifikasi.
            </p>
          </>
        )}
      </div>
    </div>
  );
};
