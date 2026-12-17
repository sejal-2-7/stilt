/**
 * How people choose a spot when they come home. These are habits, not plans:
 * nobody asks when the others leave in the morning.
 */

import { onFoot } from '../lot/lot.js';

/**
 * @typedef {import('../lot/lot.js').Lot} Lot
 * @typedef {import('../lot/make.js').Car} Car
 * @typedef {import('./way.js').Parked} Parked
 * @typedef {'considerate' | 'careless'} Habit
 * @typedef {Map<string, number>} Arrangement   car to cell; cars on the road are left out
 */

/** @type {Record<Habit, string>} */
export const HABITS = {
  considerate: 'Pull all the way in, near their own lift',
  careless: 'Take the first spot they see',
};

/** Cars in the order they come home. @param {readonly Car[]} cars */
export const homecoming = (cars) => [...cars].sort((a, b) => a.returns - b.returns || compare(a.id, b.id));

/** Cars that go out, in the order they leave. @param {readonly Car[]} cars */
export const goingOut = (cars) =>
  cars.filter((c) => c.leaves !== null).sort((a, b) => (a.leaves ?? 0) - (b.leaves ?? 0) || compare(a.id, b.id));

/** @param {string} a @param {string} b */
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Parks everybody, one after another, without moving anybody.
 * @param {Lot} lot @param {readonly Car[]} cars @param {Habit} [habit]
 * @returns {Arrangement}
 */
export function parkByHabit(lot, cars, habit = 'considerate') {
  /** @type {Parked} */
  const parked = new Array(lot.next.length).fill(undefined);
  /** @type {Arrangement} */
  const arrangement = new Map();
  for (const car of homecoming(cars)) {
    const spot = habit === 'careless' ? firstFree(lot, parked) : farIn(lot, parked, car);
    if (spot === undefined) continue;
    parked[spot] = car.id;
    arrangement.set(car.id, spot);
  }
  return arrangement;
}

/** The free spot with the shortest drive from a gate. @param {Lot} lot @param {Parked} parked */
function firstFree({ gates, next, spotNumber }, parked) {
  const seen = new Set(gates);
  for (const cell of seen) {
    if (spotNumber.has(cell)) return cell;
    for (const to of next[cell] ?? []) if (parked[to] === undefined) seen.add(to);
  }
  return undefined;
}

/**
 * Of the spots that would not shut off another free one, the spot nearest to
 * the car's own lift. In a row of three this is always the innermost one, so
 * a lot parked this way fills up completely.
 * @param {Lot} lot @param {Parked} parked @param {Car} car
 */
function farIn(lot, parked, car) {
  const lift = lot.lifts.get(car.building);
  /** @type {number | undefined} */
  let best;
  let nearest = Infinity;
  for (const spot of harmlessSpots(lot, parked)) {
    const walk = lift === undefined ? 0 : onFoot(lot, spot, lift);
    if (walk < nearest || (walk === nearest && spot < (best ?? Infinity))) {
      best = spot;
      nearest = walk;
    }
  }
  return best;
}

/**
 * Free spots that can be reached now, and that shut off no other free spot
 * once a car stands there.
 *
 * This walks through the free part of the lot once and notes, for every cell,
 * the earliest cell that its branch can get back to by another way. A branch
 * that can only get back through a spot is shut off by a car on that spot.
 * @param {Lot} lot @param {Parked} parked
 * @returns {number[]}
 */
export function harmlessSpots({ next, gates, spotNumber }, parked) {
  const entered = new Int32Array(next.length); // 0 is not yet
  const back = new Int32Array(next.length);
  /** Free spots in the branch that starts here. */
  const holds = new Int32Array(next.length);
  const harmful = new Uint8Array(next.length);
  /** @type {number[]} */
  const found = [];
  let clock = 1; // time 1 is the road, where every gate leads

  for (const gate of gates) {
    if (entered[gate]) continue;
    entered[gate] = back[gate] = ++clock;
    /** @type {{cell: number, parent: number, i: number}[]} */
    const path = [{ cell: gate, parent: -1, i: 0 }];
    while (path.length > 0) {
      const here = /** @type {{cell: number, parent: number, i: number}} */ (path.at(-1));
      const { cell, parent } = here;
      const to = next[cell]?.[here.i++];
      if (to !== undefined) {
        if (parked[to] !== undefined || to === parent) continue;
        if (entered[to]) back[cell] = Math.min(num(back, cell), num(entered, to));
        else {
          entered[to] = back[to] = ++clock;
          path.push({ cell: to, parent: cell, i: 0 });
        }
        continue;
      }
      path.pop();
      if (gates.includes(cell)) back[cell] = 1;
      if (spotNumber.has(cell)) {
        found.push(cell);
        holds[cell] = num(holds, cell) + 1;
      }
      if (parent < 0) continue;
      if (num(holds, cell) > 0 && num(back, cell) >= num(entered, parent)) harmful[parent] = 1;
      holds[parent] = num(holds, parent) + num(holds, cell);
      back[parent] = Math.min(num(back, parent), num(back, cell));
    }
  }
  return found.filter((cell) => !harmful[cell]);
}

/** @param {Int32Array} list @param {number} i */
const num = (list, i) => /** @type {number} */ (list[i]);
