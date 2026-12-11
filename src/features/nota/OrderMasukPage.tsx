import React from 'react';
import { OrderInbox } from './OrderInbox';
import { orderToNota, type MessengerOrder } from './orders';

/** Kunci sessionStorage: order yang akan dibuatkan nota (dibaca halaman Nota). */
export const NOTA_FROM_ORDER_KEY = 'portal-cibubur:nota-from-order';

/** Smart Messenger → Order masuk: seluruh order dari Google Form. */
export const OrderMasukPage: React.FC = () => {
  const toNota = (o: MessengerOrder) => {
    try {
      sessionStorage.setItem(NOTA_FROM_ORDER_KEY, JSON.stringify(orderToNota(o)));
    } catch {
      /* tetap pindah halaman */
    }
    window.location.hash = '#staf-nota';
  };
  return (
    <section className="bg-stone-50 min-h-[70vh] py-8 sm:py-12">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6">
        <p className="text-xs text-slate-500">Smart Messenger</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Order masuk</h1>
        <p className="mt-1 text-sm text-slate-600">Seluruh order dari Google Form. Tekan “Buat nota” untuk langsung mengisi nota dari order tersebut.</p>
        <div className="mt-6">
          <OrderInbox onNota={toNota} />
        </div>
      </div>
    </section>
  );
};
