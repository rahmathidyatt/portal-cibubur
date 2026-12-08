import test from 'node:test';
import assert from 'node:assert/strict';
import { editRuns, editedDocxName, findAll, replaceInRuns, spliceRuns } from './docxEdit';

test('docx: ubah teks paragraf menjaga run (format) yang tidak berubah', () => {
  // "Nama: " (biasa) + "Budi" (tebal) + " – Max" (biasa)
  const runs = ['Nama: ', 'Budi', ' – Max'];
  assert.deepEqual(editRuns(runs, 'Nama: Budi Santoso – Max'), ['Nama: ', 'Budi Santoso', ' – Max']);
  assert.deepEqual(editRuns(runs, 'Nama: Ani – Max'), ['Nama: ', 'Ani', ' – Max']);
  assert.deepEqual(editRuns(runs, 'Nama: Budi – Warrior'), ['Nama: ', 'Budi', ' – Warrior']);
  assert.deepEqual(editRuns(runs, 'Nama: Budi – Max'), runs);
  assert.deepEqual(spliceRuns(['ab', 'cd'], 0, 0, 'X'), ['Xab', 'cd']);
  assert.deepEqual(spliceRuns(['ab', 'cd'], 1, 3, ''), ['a', 'd']);
  assert.equal(editRuns(['a', 'b', 'c'], 'xyz').join(''), 'xyz');
});

test('docx: cari & ganti lintas run, nama file', () => {
  assert.deepEqual(findAll('Jl. Raya, jl. Kecil', 'jl.', false), [0, 10]);
  const r = replaceInRuns(['Tanggal 1', '2 Des', 'ember 2026'], '12 Desember', '19 Desember', true);
  assert.equal(r.count, 1);
  assert.equal(r.runs.join(''), 'Tanggal 19 Desember 2026');
  assert.equal(r.runs.length, 3);
  assert.equal(editedDocxName('Kontrak Sewa.docx'), 'Kontrak Sewa-edit.docx');
});
