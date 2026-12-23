import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bcCaption, cardDate, matchPhotoFiles, photosToDelete, shortName, wrapText } from './birthdayBc';

test('shortName & cardDate', () => {
  assert.equal(shortName('Suzan (OTFC)'), 'Suzan');
  assert.equal(shortName('Eka Novi'), 'Eka Novi');
  assert.equal(cardDate('2026-12-01'), '1 Dec 2026');
  assert.equal(cardDate('2026-11-25'), '25 Nov 2026');
});

test('bcCaption English dengan hashtag', () => {
  assert.equal(
    bcCaption('Suzan (OTFC)', 'May the spirit to grow, achieve, and pursue your dreams continue to guide your journey.'),
    'Happy Birthday Suzan (OTFC) 🥳🥳🥳\nMay the spirit to grow, achieve, and pursue your dreams continue to guide your journey.\n\n#BrightonRealEstate #MimpiJadiNyata'
  );
});

test('matchPhotoFiles mencocokkan kode di nama file', () => {
  const r = matchPhotoFiles(['alatbranding-BRIGITA--BRIG--front.jpg', 'otfc.png', 'foto suzan.jpg', 'BRIG-2.jpg'], ['BRIG', 'OTFC', 'ABCD']);
  assert.equal(r.matched.get('BRIG'), 0);
  assert.equal(r.matched.get('OTFC'), 1);
  assert.deepEqual(r.unmatched, [2, 3]); // BRIG sudah terpakai file pertama
});

test('photosToDelete: simpan bulan ini & bulan depan', () => {
  const b = [
    { code: 'AAAA', name: 'A', month: 11, day: 1 },
    { code: 'BBBB', name: 'B', month: 12, day: 1 },
    { code: 'CCCC', name: 'C', month: 1, day: 1 }
  ];
  assert.deepEqual(photosToDelete(['AAAA', 'BBBB', 'CCCC', 'ZZZZ'], b, 12), ['AAAA', 'ZZZZ']);
});

test('wrapText', () => {
  const m = (s: string) => s.length;
  assert.deepEqual(wrapText('satu dua tiga empat', 9, m), ['satu dua', 'tiga', 'empat']);
  assert.deepEqual(wrapText('a b c d e', 1, m, 2), ['a', 'b…']);
});
