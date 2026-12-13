/** Brighton Chat (chat.brighton.co.id) belum punya API, jadi kirim = salin teks lalu buka Brighton Chat. */
export const BRIGHTON_CHAT_URL = 'https://chat.brighton.co.id/chat';

/** Salin teks ke clipboard (true bila berhasil). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Salin teks lalu buka Brighton Chat di tab baru. Disalin lebih dulu karena clipboard butuh halaman portal
 * masih aktif; tab baru tetap dibuka dalam rentang klik pengguna sehingga tidak diblokir.
 */
export async function openBrightonChat(text: string): Promise<boolean> {
  const copied = await copyText(text);
  window.open(BRIGHTON_CHAT_URL, '_blank', 'noopener');
  return copied;
}
