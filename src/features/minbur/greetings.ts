/**
 * Sapaan Epigram saat website dibuka: salam sesuai waktu (WIB) + satu kalimat acak seputar properti.
 * Isinya ajakan & tips umum (bukan data/angka), supaya selalu benar kapan pun tampil.
 */

type Line = [id: string, en: string];

export const GREETING_LINES: Line[] = [
  ['Ada listing yang mau dipasarkan hari ini?', 'Got a listing to market today?'],
  ['Semoga hari ini banyak survei lokasi yang lancar.', 'Wishing you plenty of smooth site visits today.'],
  ['Foto listing yang terang dan rapi bikin calon pembeli betah melihat.', 'Bright, tidy listing photos keep buyers looking longer.'],
  ['Jangan lupa cek legalitas sertifikat sebelum transaksi, ya.', "Don't forget to check the title documents before any deal."],
  ['Klien siap KPR? Siapkan dokumennya sejak awal biar prosesnya cepat.', 'Client going for a mortgage? Prepare the documents early to speed things up.'],
  ['Deskripsi listing yang jelas membantu klien memutuskan lebih cepat.', 'A clear listing description helps clients decide faster.'],
  ['Satu follow-up yang tepat waktu bisa jadi closing berikutnya.', 'One timely follow-up could be your next closing.'],
  ['Sudah cek jadwal floor time bulan ini?', "Have you checked this month's floor time schedule?"],
  ['Butuh bantuan edit foto atau deskripsi listing? Coba menu Epigram.', 'Need help editing photos or listing descriptions? Try the Epigram menu.'],
  ['Pantau tren harga properti terbaru di Insight Properti.', 'Follow the latest property price trends in Property Insights.'],
  ['Kenali kebutuhan klien dulu, baru tawarkan properti yang pas.', 'Understand the client first, then offer the right property.'],
  ['Rumah yang tepat untuk klien sering ditemukan lewat pertanyaan yang tepat.', 'The right home is often found by asking the right questions.'],
  ['Survei lokasi di jam ramai membantu klien membayangkan suasana aslinya.', 'Visiting at busy hours helps clients picture the real atmosphere.'],
  ['Simpan nomor penting kantor di menu Tim Inti, ya.', 'Keep the office contacts handy in the Core Team section.'],
  ['Akses jalan, banjir, dan fasilitas sekitar sering jadi pertimbangan utama pembeli.', 'Road access, flood risk and nearby facilities often matter most to buyers.'],
  ['Kejujuran soal kondisi properti membangun kepercayaan jangka panjang.', 'Being honest about a property’s condition builds long-term trust.'],
  ['Setiap klien punya cerita. Dengarkan dulu, tawarkan kemudian.', 'Every client has a story. Listen first, offer later.'],
  ['Hitung simulasi cicilan bersama klien bikin keputusan lebih mantap.', 'Running the instalment simulation with clients makes decisions easier.'],
  ['Listing yang diperbarui rutin terlihat lebih dipercaya.', 'Listings that are updated regularly look more trustworthy.'],
  ['Tanya Epigram kalau butuh info kantor, jadwal, atau kontak.', 'Ask Epigram for office info, schedules or contacts.'],
  ['Semangat closing! Brighton HUB Cibubur siap mendukung.', 'Go for that closing! Brighton HUB Cibubur has your back.'],
  ['Pastikan janji temu dengan klien sudah dikonfirmasi H-1.', 'Make sure client appointments are confirmed a day ahead.'],
  ['Properti bagus perlu cerita yang bagus juga saat dipromosikan.', 'A good property deserves a good story when you promote it.'],
  ['Bawa data pembanding harga sekitar saat negosiasi.', 'Bring nearby price comparisons to the negotiation.'],
  ['Cek kelengkapan IMB/PBG dan PBB sebelum memasarkan listing.', 'Check the building permit and land tax records before marketing a listing.'],
  ['Rawat hubungan dengan klien lama; rekomendasi sering datang dari sana.', 'Keep in touch with past clients; referrals often come from them.'],
  ['Hari yang baik untuk menelepon klien yang kemarin belum sempat dihubungi.', "A good day to call the clients you couldn't reach yesterday."],
  ['Waktu terbaik memasarkan listing adalah sekarang.', 'The best time to market a listing is now.'],
  ['Ingat: transaksi rapi dimulai dari dokumen yang lengkap.', 'Remember: a clean deal starts with complete documents.'],
  ['Terima kasih sudah mampir. Ada yang bisa Epigram bantu?', 'Thanks for stopping by. How can Epigram help?']
];

const SALAM: Record<'pagi' | 'siang' | 'sore' | 'malam', [string, string]> = {
  pagi: ['Selamat pagi!', 'Good morning!'],
  siang: ['Selamat siang!', 'Good afternoon!'],
  sore: ['Selamat sore!', 'Good afternoon!'],
  malam: ['Selamat malam!', 'Good evening!']
};

/** Menit sejak tengah malam WIB → bagian hari (sama dengan salam di beranda). */
export function partOfDay(minutes: number): keyof typeof SALAM {
  if (minutes < 11 * 60) return 'pagi';
  if (minutes < 15 * 60) return 'siang';
  if (minutes < 18 * 60) return 'sore';
  return 'malam';
}

/** Sapaan acak; `avoid` = indeks terakhir supaya kunjungan berikutnya tidak sama. */
export function pickGreeting(minutes: number, lang: 'id' | 'en', random: number, avoid = -1): { text: string; index: number } {
  let index = Math.floor(random * GREETING_LINES.length) % GREETING_LINES.length;
  if (index === avoid) index = (index + 1) % GREETING_LINES.length;
  const k = lang === 'en' ? 1 : 0;
  return { text: `${SALAM[partOfDay(minutes)][k]} ${GREETING_LINES[index][k]}`, index };
}
