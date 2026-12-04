import assert from 'node:assert/strict';
import test from 'node:test';
import { bodyBlocks, contactName, formatPhone, toWords, wrapWords } from './suratLayout';

test('nomor telepon dikelompokkan per 4 angka dari belakang', () => {
  assert.equal(formatPhone('08113009817'), '081 1300 9817');
  assert.equal(formatPhone('081130098170'), '0811 3009 8170');
  assert.equal(formatPhone('+62 811-3009-8170'), '0811 3009 8170');
  assert.equal(formatPhone('0812345678901'), '08123 4567 8901');
  assert.equal(formatPhone('0812345678'), '081 234 5678');
});

test('nama kontak memakai kode agen & trade area masuk ke paragraf pembuka', () => {
  assert.equal(contactName({ nama: 'Brigita', kode: 'brig' }), 'Brigita (BRIG)');
  assert.equal(contactName({ nama: 'Brigita', kode: '' }), 'Brigita');
  const first = bodyBlocks('Cibubur')[0];
  assert.ok(first.kind === 'para' && first.runs.some((r) => r.bold && r.text === '“Cibubur”.'));
});

test('pemecah baris: kata tidak melebihi lebar & gaya tebal tetap menempel', () => {
  const words = toWords([{ text: 'aa bb ' }, { text: '“cc”.', bold: true }, { text: ' dd' }], (r) => r.text.length);
  assert.deepEqual(words.map((w) => w.parts.map((p) => p.text).join('')), ['aa', 'bb', '“cc”.', 'dd']);
  const lines = wrapWords(words, 8, 1);
  assert.deepEqual(lines.map((l) => l.words.length), [2, 2]);
  assert.equal(lines[1].last, true);
});

test('nomor bisa ditulis 4 angka di awal atau diatur sendiri', async () => {
  const { formatPhoneFront, phoneVariants, shownPhone } = await import('./suratLayout');
  assert.equal(formatPhoneFront('08113009817'), '0811 3009 817');
  assert.deepEqual(phoneVariants('08113009817'), ['081 1300 9817', '0811 3009 817']);
  assert.deepEqual(phoneVariants('081130098170'), ['0811 3009 8170']);
  assert.equal(shownPhone({ telepon: '08113009817', teleponTampil: '0811 300 9817' }), '0811 300 9817');
  assert.equal(shownPhone({ telepon: '08113009817', teleponTampil: '0811 300 98' }), '081 1300 9817'); // angka beda → otomatis
});
