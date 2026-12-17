import assert from 'node:assert/strict';
import test from 'node:test';
import { clock } from '../src/core/clock.js';
import { CellHeap } from '../src/core/heap.js';
import { Random } from '../src/core/random.js';

test('the heap hands out the cheapest cell first, and ties by number', () => {
  const random = new Random(3);
  const heap = new CellHeap();
  const items = Array.from({ length: 3000 }, (_, cell) => ({ cell, price: random.whole(0, 40) }));
  for (const { cell, price } of random.shuffle([...items])) heap.push(cell, price);
  assert.deepEqual(items.map(() => heap.pop()), [...items].sort((a, b) => a.price - b.price || a.cell - b.cell));
  assert.equal(heap.pop(), undefined);
});

test('clocks round down', () => {
  assert.equal(clock(9 * 60 + 5.99), '9:05');
  assert.equal(clock(23 * 60), '23:00');
});
