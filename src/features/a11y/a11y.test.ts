import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseA11y } from './a11y';

test('parseA11y hanya menerima fitur yang dikenal', () => {
  assert.deepEqual(parseA11y(null), []);
  assert.deepEqual(parseA11y('rusak'), []);
  assert.deepEqual(parseA11y('{"a":1}'), []);
  assert.deepEqual(parseA11y('["bigtext","asing","bigtext",3,"voice","mono"]'), ['bigtext', 'mono']);
});
