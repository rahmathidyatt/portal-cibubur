import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, parseAnswers, PROFILES, profileOf, scoreDisc } from './discCalc';

/** Jawaban rekaan (bukan data agen): 48 huruf = Paling Ada, Paling Kurang untuk nomor 1–24. */
const answersOf = (s: string) => parseAnswers(s.split(''))!;

test('hitungan sama dengan Software DISC (jawaban rekaan 1)', () => {
  const r = scoreDisc(answersOf('CADCADABACBAABDABADAADACDABABDDAACCDBABDACACACBD'));
  assert.deepEqual(r.line1, [2, 5, 8, 3, 6]);
  assert.deepEqual(r.line2, [6, 5, 5, 3, 5]);
  assert.deepEqual(r.line3, [-4, 0, 3, 0]);
  assert.deepEqual(r.graph1, [-4, 3, 3, -1.5]);
  assert.deepEqual(r.graph2, [0, 0, 1.5, 4]);
  assert.deepEqual(r.graph3, [-1.5, 0.5, 3, 1.5]);
  assert.deepEqual([r.pattern1, r.pattern2, r.pattern3], [25, 16, 35]);
});

test('hitungan sama dengan Software DISC (jawaban rekaan 2 & 3)', () => {
  const a = scoreDisc(answersOf('DBDCDBCABCBACDDBDBADDACADBACACCBCDDCDAABDCADCDDB'));
  assert.deepEqual(a.graph1, [-1.3, -2.5, 0.5, 2]);
  assert.deepEqual([a.pattern1, a.pattern2, a.pattern3], [16, 21, 38]);
  const b = scoreDisc(answersOf('DCCADBBCABADCABDDBADDBCADCCDDBDABABABCBADCBDCABD'));
  assert.deepEqual(b.line1, [3, 3, 7, 3, 8]);
  assert.deepEqual([b.pattern1, b.pattern2, b.pattern3], [15, 35, 17]);
});

test('pola dan deskripsi', () => {
  assert.equal(PROFILES.length, 40);
  assert.equal(profileOf(12)?.title, 'MEDIATOR');
  assert.equal(profileOf(16)?.title, 'PERFECTIONIST');
  assert.ok(profileOf(16)!.desc.startsWith('Berpikir sistematis'));
  assert.equal(profileOf(null), null);
  // semua nilai ≤ 0 tidak cocok dengan pola mana pun (di Excel: error)
  assert.equal(classify([-1, -2, 0, -0.5]), null);
});

test('jawaban tidak lengkap ditolak', () => {
  assert.equal(parseAnswers('AB'.repeat(23).split('')), null);
  assert.equal(parseAnswers(('AB'.repeat(23) + 'AX').split('')), null);
});
