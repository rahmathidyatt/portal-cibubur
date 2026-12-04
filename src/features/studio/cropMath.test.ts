import assert from 'node:assert/strict';
import test from 'node:test';
import { fitRect, moveRect, parseRatio, resizeRect } from './cropMath';

test('kotak crop awal mengikuti rasio & berada di tengah', () => {
  assert.deepEqual(fitRect(1000, 800, null), { x: 0, y: 0, w: 1000, h: 800 });
  assert.deepEqual(fitRect(1000, 800, 1), { x: 100, y: 0, w: 800, h: 800 });
  const story = fitRect(1000, 800, 9 / 16);
  assert.equal(Math.round(story.h), 800);
  assert.equal(Math.round(story.w), 450);
  assert.equal(parseRatio('1080', '1350'), 0.8);
  assert.equal(parseRatio('3,5', '2'), 1.75);
  assert.equal(parseRatio('0', '2'), null);
});

test('geser & tarik sudut tetap di dalam foto dan menjaga rasio', () => {
  const r = { x: 100, y: 100, w: 200, h: 200 };
  assert.deepEqual(moveRect(r, 900, -500, 1000, 800), { x: 800, y: 0, w: 200, h: 200 });
  const big = resizeRect(r, 'se', 5000, 10, 1, 1000, 800);
  assert.deepEqual(big, { x: 100, y: 100, w: 700, h: 700 }); // dibatasi tinggi foto
  const free = resizeRect(r, 'nw', 50, -30, null, 1000, 800);
  assert.deepEqual(free, { x: 150, y: 70, w: 150, h: 230 });
  const tiny = resizeRect(r, 'ne', -1000, 1000, null, 1000, 800);
  assert.deepEqual(tiny, { x: 100, y: 268, w: 32, h: 32 });
});
