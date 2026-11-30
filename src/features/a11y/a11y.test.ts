import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseA11y, speakableText } from './a11y';

test('parseA11y hanya menerima fitur yang dikenal', () => {
  assert.deepEqual(parseA11y(null), []);
  assert.deepEqual(parseA11y('rusak'), []);
  assert.deepEqual(parseA11y('{"a":1}'), []);
  assert.deepEqual(parseA11y('["bigtext","asing","bigtext",3,"voice"]'), ['bigtext', 'voice']);
});

test('speakableText merapikan spasi dan memotong teks panjang', () => {
  assert.equal(speakableText('  Halo\n\n  dunia  '), 'Halo dunia');
  const long = 'Kalimat pertama cukup panjang. '.repeat(30);
  const out = speakableText(long, 100);
  assert.ok(out.length <= 101);
  assert.ok(out.endsWith('…'));
});
