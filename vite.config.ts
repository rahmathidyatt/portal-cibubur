import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Akhiran ".c2" pada nama file build: alamat file lama sempat tersimpan (cache) berisi halaman HTML
// cadangan saat deploy 23 Des 2026, sehingga portal berlayar putih. Nama baru menghindari cache rusak itu.
const SUFFIX = 'c2';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        entryFileNames: `assets/[name]-[hash].${SUFFIX}.js`,
        chunkFileNames: `assets/[name]-[hash].${SUFFIX}.js`,
        assetFileNames: `assets/[name]-[hash].${SUFFIX}[extname]`
      }
    }
  }
});
