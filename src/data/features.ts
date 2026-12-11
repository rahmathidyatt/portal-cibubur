/**
 * Saklar fitur portal. Ubah ke `true` untuk menampilkan kembali fitur yang
 * sedang disembunyikan (kode & data tetap ada).
 */
export const FEATURES = {
  /** Reservasi Dealing Room (menu, halaman #dealing-room, kartu beranda). */
  dealingRoom: false,
  /** Pendaftaran jaga harian Floortime (jadwal kini ditentukan kantor lewat Floor Time Scheduler). */
  floortimeRegistration: false,
  /** Request "Tambah jadwal" floor time (sementara hanya "Pindah jadwal"). */
  floortimeAddRequest: false,
  /** Maskot "Si O" yang berjalan di bawah (pembuka chat Epigram melayang). Chat tetap ada di Epigram → Tanya. */
  epigramMascot: false
} as const;
