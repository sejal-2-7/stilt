import assert from 'node:assert/strict';
import test from 'node:test';
import { societyFromText, societyToText } from '../src/lot/file.js';
import { onFoot, readLot } from '../src/lot/lot.js';
import { makeSociety, SIZES } from '../src/lot/make.js';
import { parkByHabit } from '../src/night/habits.js';

test('a spot can only be left the way the car faces', () => {
  const lot = readLot(['||.', '..G']);
  assert.deepEqual(lot.next[0], [3]);
  assert.deepEqual(lot.next[2], [5]);
  assert.deepEqual(lot.next[4], [1, 3, 5]);
  assert.deepEqual([...lot.spotNumber], [[0, 1], [1, 2]]);
  assert.throws(() => readLot(['-', 'G']), /Spot 1 \(line 1, place 1\) cannot be reached/);
  assert.throws(() => readLot(['|G']), /cannot be reached/);
  assert.equal(readLot(['-G']).spots.length, 1);
});

test('a drawing that makes no sense is explained', () => {
  /** @type {[string[], RegExp][]} */
  const wrong = [
    [[], /empty/],
    [['|x', 'G.'], /"x" at line 1, place 2 means nothing/],
    [['|', '.'], /no gate/],
    [['.', 'G'], /no spots/],
    [['|1', 'G1'], /second lift at line 2, place 2/],
    [['|'.repeat(50_000), 'G'], /too large/],
  ];
  for (const [drawing, message] of wrong) assert.throws(() => readLot(drawing), message);
});

test('walking distance counts both ways', () => {
  const lot = readLot(['|||', '...', '..G']);
  assert.equal(onFoot(lot, 0, 8), 4);
  assert.equal(onFoot(lot, 8, 0), 4);
});

test('the same number always makes the same society, at every size', () => {
  const spots = { building: 40, pair: 120, deep: 216, complex: 640 };
  for (const size of /** @type {(keyof typeof SIZES)[]} */ (['building', 'pair', 'deep', 'complex'])) {
    for (let seed = 0; seed < 6; seed++) {
      const society = makeSociety({ size, seed });
      assert.deepEqual(society, makeSociety({ size, seed }));
      assert.equal(society.lot.spots.length, spots[size]);
      assert.equal(new Set(society.cars.map((c) => c.id)).size, society.cars.length);
      assert.ok(society.cars.every((c) => society.lot.lifts.has(c.building) && c.returns < 1440 && (c.leaves === null || c.leaves <= 720)));
    }
  }
  assert.equal(makeSociety({ size: 'building', cars: 40 }).cars.length, 40);
  for (const cars of [0, 41, 1.5]) assert.throws(() => makeSociety({ size: 'building', cars }), /from 1 to 40/);
});

test('a file brings back the same lot, cars and spots', () => {
  for (let seed = 0; seed < 10; seed++) {
    const society = makeSociety({ size: 'pair', seed });
    const arrangement = parkByHabit(society.lot, society.cars);
    const read = societyFromText(societyToText(society, arrangement));
    assert.deepEqual(read.society, society);
    assert.deepEqual([...(read.arrangement ?? [])].sort(), [...arrangement].sort());
    assert.equal(societyFromText(societyToText(society)).arrangement, undefined);
  }
});

test('a broken file says where it is broken', () => {
  const society = makeSociety({ size: 'building' });
  const good = () => JSON.parse(societyToText(society, parkByHabit(society.lot, society.cars)));
  /** @type {[(f: any) => void, RegExp][]} */
  const breaks = [
    [(f) => (f.format = 'x'), /not a Stilt file/],
    [(f) => (f.version = 9), /version 9/],
    [(f) => (f.drawing = 'G'), /"drawing" must be a list/],
    [(f) => (f.drawing[0] = '?'), /"\?" at line 1/],
    [(f) => (f.cars = []), /at least one car/],
    [(f) => (f.cars[2] = null), /cars\[2\] must be an object/],
    [(f) => (f.cars[2].id = f.cars[1].id), /Two cars are called/],
    [(f) => (f.cars[2].id = ''), /cars\[2\]\.id/],
    [(f) => (f.cars[2].building = 'Z'), /letter from A to I/],
    [(f) => (f.cars[2].colour = 'url(x)'), /colour must be one of/],
    [(f) => (f.cars[2].returns = '25:00'), /cars\[2\]\.returns must be a time/],
    [(f) => delete f.cars[2].leaves, /cars\[2\]\.leaves must be a time/],
    [(f) => (f.cars[2].spot = 99), /spot must be a number from 1 to 40/],
    [(f) => (f.cars[2].spot = f.cars[1].spot), /are both on spot/],
  ];
  for (const [change, message] of breaks) {
    const file = good();
    change(file);
    assert.throws(() => societyFromText(JSON.stringify(file)), message);
  }
  assert.throws(() => societyFromText('{'), /not valid JSON/);
  assert.throws(() => societyFromText('null'), /not a Stilt file/);
});
