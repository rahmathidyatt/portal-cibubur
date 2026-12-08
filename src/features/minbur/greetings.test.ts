import test from 'node:test';
import assert from 'node:assert/strict';
import { GREETING_LINES, partOfDay, pickGreeting } from './greetings';

test('sapaan Epigram: salam sesuai waktu, ID/EN, tidak mengulang yang terakhir', () => {
  assert.equal(partOfDay(7 * 60), 'pagi');
  assert.equal(partOfDay(13 * 60), 'siang');
  assert.equal(partOfDay(16 * 60), 'sore');
  assert.equal(partOfDay(20 * 60), 'malam');
  assert.ok(GREETING_LINES.length >= 30);
  const a = pickGreeting(8 * 60, 'id', 0);
  assert.match(a.text, /^Selamat pagi! /);
  assert.equal(pickGreeting(8 * 60, 'id', 0, a.index).index, (a.index + 1) % GREETING_LINES.length);
  assert.match(pickGreeting(20 * 60, 'en', 0.5).text, /^Good evening! /);
  for (const [id, en] of GREETING_LINES) assert.ok(id.length > 10 && en.length > 10 && id.length < 120);
});
