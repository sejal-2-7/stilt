import assert from 'node:assert/strict';
import test from 'node:test';
import { Random } from '../src/core/random.js';
import { readLot } from '../src/lot/lot.js';
import { makeSociety } from '../src/lot/make.js';
import { harmlessSpots, parkByHabit } from '../src/night/habits.js';
import { addUp, parkedBefore, runNight } from '../src/night/night.js';
import { anotherNight } from '../src/night/unpunctual.js';
import { findWay } from '../src/night/way.js';
import { anyhow, oddCars, oddLot } from './support/odd-lot.js';
import { replay } from './support/replay.js';

/** @typedef {import('../src/lot/lot.js').Lot} Lot */

/** Some random cars standing in a lot. @param {Lot} lot @param {number} seed */
function someParked(lot, seed) {
  const random = new Random(seed);
  const full = random.next();
  /** @type {(string | undefined)[]} */
  const parked = new Array(lot.next.length).fill(undefined);
  for (const spot of lot.spots) if (random.next() < full) parked[spot] = `T${spot}`;
  return parked;
}

test('the way out disturbs the fewest owners, checked by trying every way', () => {
  let blocked = 0;
  for (let seed = 0; seed < 400; seed++) {
    const lot = oddLot(seed);
    if (lot.next.length > 30) continue;
    const parked = someParked(lot, seed);
    for (const spot of lot.spots) {
      // Every way that never visits a cell twice.
      let best = [Infinity, Infinity];
      /** @param {number} cell @param {Set<number>} seen @param {number} cars */
      const tryAll = (cell, seen, cars) => {
        if (cars > (best[0] ?? 0) || (cars === best[0] && seen.size > (best[1] ?? 0))) return;
        if (lot.gates.includes(cell)) {
          best = [cars, seen.size];
          return;
        }
        for (const to of lot.next[cell] ?? []) {
          if (seen.has(to)) continue;
          seen.add(to);
          tryAll(to, seen, cars + (parked[to] === undefined ? 0 : 1));
          seen.delete(to);
        }
      };
      tryAll(spot, new Set([spot]), 0);
      const way = findWay(lot, parked, spot);
      assert.deepEqual([way.inTheWay.length, way.cells.length], best, `lot ${seed}, spot ${spot}`);
      assert.deepEqual(way.inTheWay, way.cells.slice(1).reverse().flatMap((c) => parked[c] ?? []));
      if (way.inTheWay.length > 0) blocked++;
    }
  }
  assert.ok(blocked > 300);
});

test('a harmless spot shuts off no other, checked by parking on each one', () => {
  let harmful = 0;
  for (let seed = 0; seed < 600; seed++) {
    const lot = oddLot(seed);
    const parked = someParked(lot, seed);
    /** @param {number} [extra] */
    const reachable = (extra) => {
      const seen = new Set(lot.gates);
      for (const cell of seen) for (const to of lot.next[cell] ?? []) if (parked[to] === undefined && to !== extra) seen.add(to);
      return lot.spots.filter((s) => seen.has(s));
    };
    const free = reachable();
    const expected = free.filter((spot) => reachable(spot).length === free.length - 1);
    harmful += free.length - expected.length;
    assert.deepEqual(harmlessSpots(lot, parked).sort((a, b) => a - b), expected, `lot ${seed}`);
    if (free.length > 0) assert.ok(expected.length > 0);
  }
  assert.ok(harmful > 300);
});

test('pulling all the way in fills every spot without moving anybody', () => {
  for (let seed = 0; seed < 300; seed++) {
    const lot = oddLot(seed);
    const cars = oddCars(lot, seed);
    const arrangement = parkByHabit(lot, cars);
    assert.equal(arrangement.size, cars.length);
    assert.equal(addUp(runNight(lot, cars, arrangement)).evening, 0);
  }
  const { lot, cars } = makeSociety({ size: 'complex', cars: 640 });
  assert.equal(parkByHabit(lot, cars).size, 640);
});

test('taking the first free spot leaves cars on the road, and spots empty', () => {
  const { lot, cars } = makeSociety({ size: 'pair' });
  const night = runNight(lot, cars, parkByHabit(lot, cars, 'careless'));
  assert.equal(addUp(night).calls, 0);
  // Only the front row of each side fills: 24 spots on both.
  assert.equal(night.onTheRoad.length, cars.length - 48);
});

test('every night can really be driven, one cell at a time', () => {
  let calls = 0;
  for (let seed = 0; seed < 300; seed++) {
    const lot = oddLot(seed);
    const cars = oddCars(lot, seed);
    for (const arrangement of [parkByHabit(lot, cars), parkByHabit(lot, cars, 'careless'), anyhow(lot, cars, seed)]) {
      const night = runNight(lot, cars, arrangement);
      const left = replay(lot, night);
      const staying = cars.filter((c) => c.leaves === null && arrangement.has(c.id));
      assert.deepEqual([...left.values()].sort(), staying.map((c) => c.id).sort());
      assert.equal(night.moves.length, arrangement.size * 2 - staying.length);
      calls += addUp(night).calls;
    }
  }
  assert.ok(calls > 500);
  const { lot, cars } = makeSociety({ size: 'complex' });
  replay(lot, runNight(lot, cars, parkByHabit(lot, cars)));
});

test('three cars in a row, worked out on paper', () => {
  const lot = readLot(['|', '|', '|', 'G']);
  /** @param {string} id @param {number} returns @param {number | null} leaves */
  const car = (id, returns, leaves) => ({ id, returns, leaves, building: 1, colour: 'white' });
  const cars = [car('early', 1080, 400), car('late', 1140, 500), car('home', 1200, null)];
  const night = runNight(lot, cars, parkByHabit(lot, cars));
  assert.deepEqual(night.moves.map((m) => [m.car, m.what, m.phoned, m.waited]), [
    ['early', 'in', [], 0],
    ['late', 'in', [], 0],
    ['home', 'in', [], 0],
    ['early', 'out', ['home', 'late'], 7],
    ['late', 'out', ['home'], 6],
  ]);
  const bill = addUp(night);
  assert.deepEqual({ ...bill, callsTo: [...bill.callsTo] }, {
    calls: 3, evening: 0, morning: 3, woken: 2, blocked: 2, waited: 13, callsTo: [['home', 2], ['late', 1]], onTheRoad: 0,
  });

  // Turned round, nobody is phoned in the morning, but the evening pays for it.
  const turned = addUp(runNight(lot, cars, new Map([['home', 0], ['late', 1], ['early', 2]])));
  assert.deepEqual([turned.evening, turned.morning, turned.woken], [3, 0, 0]);
  const lateHome = cars.map((c) => (c.id === 'home' ? { ...c, returns: 1350 } : c));
  assert.equal(addUp(runNight(lot, lateHome, new Map([['home', 0], ['late', 1], ['early', 2]]))).woken, 2);
});

test('an impossible arrangement is refused', () => {
  const { lot, cars } = makeSociety({ size: 'building' });
  const [a, b] = cars;
  const spot = lot.spots[0] ?? 0;
  assert.ok(a && b);
  assert.throws(() => runNight(lot, cars, new Map([[a.id, spot], [b.id, spot]])), /are both on spot 1/);
  assert.throws(() => runNight(lot, cars, new Map([['Z-1', spot]])), /no car called Z-1/);
  assert.throws(() => runNight(lot, cars, new Map([[a.id, lot.gates[0] ?? 0]])), /not on a parking spot/);
});

test('the picture before a move shows who is there', () => {
  const { lot, cars } = makeSociety({ size: 'building' });
  const night = runNight(lot, cars, parkByHabit(lot, cars));
  const there = (/** @type {number} */ at) => parkedBefore(lot, night, at).filter((c) => c !== undefined).length;
  assert.equal(there(0), 0);
  assert.equal(there(cars.length), cars.length);
  assert.equal(there(night.moves.length), cars.filter((c) => c.leaves === null).length);
});

test('on another night the same people are off by about as much as asked', () => {
  const { cars } = makeSociety({ size: 'complex' });
  assert.deepEqual(anotherNight(cars, 0, 5), cars);
  assert.deepEqual(anotherNight(cars, 40, 5), anotherNight(cars, 40, 5));
  assert.notDeepEqual(anotherNight(cars, 40, 5), anotherNight(cars, 40, 6));
  const spread = (/** @type {number[]} */ list) => Math.sqrt(list.reduce((sum, n) => sum + n * n, 0) / list.length);
  const night = anotherNight(cars, 40, 5);
  assert.deepEqual(night.map((c) => c.id), cars.map((c) => c.id));
  const evening = spread(night.map((c, i) => c.returns - (cars[i]?.returns ?? 0)));
  const morning = spread(night.flatMap((c, i) => (c.leaves === null ? [] : [c.leaves - (cars[i]?.leaves ?? 0)])));
  assert.ok(evening > 36 && evening < 44, `${evening}`);
  assert.ok(morning > 12 && morning < 15, `${morning}`);
  assert.ok(night.every((c, i) => (c.leaves === null) === (cars[i]?.leaves === null)));
  const steady = anotherNight(cars, 40, 5, 0);
  assert.deepEqual(steady.map((c) => c.leaves), cars.map((c) => c.leaves));
  assert.throws(() => anotherNight(cars, 10, 1, 300), /between 0 and 240/);
  assert.throws(() => anotherNight(cars, -1, 1), /between 0 and 240/);
});
