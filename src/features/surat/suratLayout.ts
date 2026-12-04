/** Surat Perkenalan Layanan Brighton: isi tetap, format nomor, dan pemecah baris (rata kiri-kanan). */

export interface SuratData {
  nama: string;
  kode: string;
  jabatan: string;
  bisnisUnit: string;
  telepon: string;
  /** Nomor seperti tertulis di surat/flyer (spasi bisa diatur sendiri). */
  teleponTampil: string;
  tradeArea: string;
}

/** Potongan teks dengan gaya. */
export interface Run {
  text: string;
  bold?: boolean;
  underline?: boolean;
}

export type Block =
  | { kind: 'para'; runs: Run[]; gap: number; justify: boolean }
  | { kind: 'heading'; text: string; gap: number }
  | { kind: 'dot'; runs: Run[]; gap: number } // "· " rata kiri
  | { kind: 'bullet'; runs: Run[]; gap: number }; // "•" rata kiri-kanan

/** Nomor HP dikelompokkan dari belakang per 4 angka: 0811 3009 8170, 081 1300 9817, 08123 4567 8901. */
export function formatPhone(raw: string): string {
  const d = phoneDigits(raw);
  if (d.length <= 4) return d;
  if (d.length === 10) return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  const groups: string[] = [];
  let rest = d;
  while (rest.length > 4 && groups.length < 2) {
    groups.unshift(rest.slice(-4));
    rest = rest.slice(0, -4);
  }
  return [rest, ...groups].join(' ');
}

/** Angka nomor HP setelah +62/62 diganti 0. */
export function phoneDigits(raw: string): string {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('62')) d = `0${d.slice(2)}`;
  else if (d && !d.startsWith('0')) d = `0${d}`;
  return d;
}

/** Nomor dikelompokkan dari depan: 4 angka, 4 angka, sisanya (0811 3009 817). */
export function formatPhoneFront(raw: string): string {
  const d = phoneDigits(raw);
  return [d.slice(0, 4), d.slice(4, 8), d.slice(8)].filter(Boolean).join(' ');
}

/** Pilihan penulisan nomor (tanpa duplikat). */
export const phoneVariants = (raw: string): string[] => [...new Set([formatPhone(raw), formatPhoneFront(raw)])];

/** Nomor yang ditulis: hasil atur sendiri bila angkanya sama, selain itu format otomatis. */
export function shownPhone(d: Pick<SuratData, 'telepon' | 'teleponTampil'>): string {
  const custom = d.teleponTampil.replace(/[^\d ]/g, '').replace(/\s+/g, ' ').trim();
  return custom && custom.replace(/ /g, '') === phoneDigits(d.telepon) ? custom : formatPhone(d.telepon);
}

export const contactName = (d: Pick<SuratData, 'nama' | 'kode'>): string => {
  const kode = d.kode.trim().toUpperCase();
  return kode ? `${d.nama.trim()} (${kode})` : d.nama.trim();
};

/** Isi surat (sama persis dengan contoh). Jarak "gap" = jarak garis dasar dari baris sebelumnya. */
export function bodyBlocks(tradeArea: string): Block[] {
  const area = tradeArea.trim() || 'Trade Area Anda';
  return [
    {
      kind: 'para',
      gap: 0,
      justify: true,
      runs: [
        { text: 'Perkenalkan saya Property Advisor dari Brighton Real Estate dengan penguasaan trade area ' },
        { text: `“${area}”.`, bold: true },
        {
          text: ' Kami sangat ingin membantu Bapak/Ibu memasarkan properti, baik menjual atau menyewakan; ataupun membeli dan menyewa. Kami sangat terbuka jika Bapak/Ibu ingin sekedar berbincang-bincang terkait harga pasar, peluang investasi baik di wilayah ini ataupun wilayah lainnya.'
        }
      ]
    },
    { kind: 'heading', text: 'Berikut Lingkup Layanan Brighton :', gap: 55 },
    { kind: 'heading', text: '1. Jual Beli Sewa Properti', gap: 44 },
    {
      kind: 'dot',
      gap: 29,
      runs: [
        {
          text: 'Bagi Penjual: Fasilitas Pemasaran secara Gratis (seperti: Banner, Iklan Online di Website, pengecekan harga pasar, Fasilitas mengantar buyer/ viewing properti, negosiasi, pengurusan legalitas dll). Sehingga Anda hanya mengeluarkan Success Fee jika properti Anda telah terjual (setelah Anda menerima manfaat layanan kami).'
        }
      ]
    },
    {
      kind: 'dot',
      gap: 28.6,
      runs: [{ text: 'Bagi Pembeli: GRATIS tanpa biaya apapun. Anda dapat mengakses aplikasi Brighton Real Estate dan menghubungi saya untuk survey properti sesuai kebutuhan Anda.' }]
    },
    { kind: 'heading', text: '2. Fast Loan', gap: 44 },
    {
      kind: 'para',
      gap: 29,
      justify: true,
      runs: [
        {
          text: 'Kami telah bekerja sama dengan puluhan Bank terkemuka di Indonesia seperti: BCA, Mandiri, Panin, CIMB Niaga, Permata, BNI, OCBC, dsb untuk membantu Anda dalam pembiayaan properti seperti: KPR, Kredit Modal Kerja, Take Over, dll. serta membantu proses pengajuan menurunkan bunga KPR yang sudah “floating” dll, tanpa tambahan biaya apapun.'
        }
      ]
    },
    { kind: 'heading', text: '3. Primary Project/Product', gap: 44 },
    {
      kind: 'para',
      gap: 29,
      justify: true,
      runs: [
        {
          text: 'Kami bekerjasama dengan puluhan Developer Nasional (Ciputra Group, Sinarmas Land, Pakuwon Group, Agung Sedayu, Summarecon, Intiland, dll) dan memiliki jaringan internasional RENIX Global Real Estate (Amerika Serikat, UK, Australia, Malaysia, Singapore, Dubai, Thailand). Sebagai agen resmi, kami dapat membantu Anda untuk membeli Product Developer dengan harga yang sama.'
        }
      ]
    },
    { kind: 'heading', text: 'Beberapa keunggulan layanan dari Brighton Real Estate :', gap: 56 },
    {
      kind: 'bullet',
      gap: 44,
      runs: [
        {
          text: 'Brighton sebagai Digital Agent Company Pertama yang mendapat sertifikat internasional untuk Quality Management dari United Kingdom yaitu: ISO 9001:2015, Brighton senantiasa berfokus memberikan layanan terbaik untuk membantu transaksi Jual, Beli atau Sewa properti Anda.'
        }
      ]
    },
    {
      kind: 'bullet',
      gap: 28.6,
      runs: [
        {
          text: 'Brighton menggunakan sistem satu jaringan dan partnership, satu-satunya di Indonesia yang didukung oleh ± 8000 Property Advisors yang berpengalaman. Dengan sistem ini maka informasi dan pelayanan bisa menjangkau di seluruh jaringan Brighton yang berada di 28+ kota besar Se-Indonesia (Batam, Medan, Pekanbaru, Palembang, Lampung, Jakarta, Bogor, Depok, Tangerang, Serang, Bekasi, Cikarang, Cibubur, Bandung, Yogyakarta, Semarang, Solo, Surabaya, Sidoarjo, Gresik, Malang, Kediri, Madiun, Jember, Bali, Balikpapan, Samarinda, Pontianak, Makassar).'
        }
      ]
    },
    {
      kind: 'bullet',
      gap: 28.6,
      runs: [
        {
          text: '#HanyadiBrighton memiliki Brighton UNI, pelatihan komprehensif untuk mencetak agen properti ahli serta memiliki LSP (Lembaga Sertifikasi Profesi) yang bisa menerbitkan sertifikat resmi yang diakui oleh negara.'
        }
      ]
    },
    {
      kind: 'bullet',
      gap: 28.6,
      runs: [
        {
          text: 'Terdepan di teknologi dengan BrightonApp. sehingga calon para klien dapat mengakses 500.000+ properti yang dipasarkan. BrightonApp dapat di download melalui App Store (iOS) dan Play Store (Android) secara gratis atau melalui website '
        },
        { text: 'www.brighton.co.id', underline: true }
      ]
    },
    {
      kind: 'para',
      gap: 56,
      justify: true,
      runs: [
        {
          text: 'Demikian perkenalan singkat ini, terima kasih atas perhatian Bapak/Ibu. Saya berharap dapat mendengar kabar atau berbincang dengan Bapak/Ibu seputar properti. Jika membutuhkan informasi dan bantuan silahkan hubungi contact saya di bawah ini.'
        }
      ]
    }
  ];
}

/** Satu kata (bisa terdiri dari beberapa gaya, mis. tanda baca tebal). */
export interface Word {
  parts: Run[];
  width: number;
}
export interface Line {
  words: Word[];
  width: number; // lebar kata tanpa spasi
  last: boolean;
}

/** Pecah potongan teks menjadi kata (spasi = batas kata). */
export function toWords(runs: Run[], measure: (r: Run) => number): Word[] {
  const words: Word[] = [];
  let cur: Run[] = [];
  const flush = () => {
    if (!cur.length) return;
    words.push({ parts: cur, width: cur.reduce((n, r) => n + measure(r), 0) });
    cur = [];
  };
  for (const run of runs) {
    const pieces = run.text.split(/(\s+)/);
    for (const p of pieces) {
      if (!p) continue;
      if (/^\s+$/.test(p)) flush();
      else cur.push({ ...run, text: p });
    }
  }
  flush();
  return words;
}

export function wrapWords(words: Word[], maxWidth: number, space: number): Line[] {
  const lines: Line[] = [];
  let cur: Word[] = [];
  let w = 0;
  for (const word of words) {
    const next = cur.length ? w + space + word.width : word.width;
    if (cur.length && next > maxWidth) {
      lines.push({ words: cur, width: cur.reduce((n, x) => n + x.width, 0), last: false });
      cur = [word];
      w = word.width;
    } else {
      cur.push(word);
      w = next;
    }
  }
  if (cur.length) lines.push({ words: cur, width: cur.reduce((n, x) => n + x.width, 0), last: true });
  return lines;
}
