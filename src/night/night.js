/**
 * One night in the parking lot: everybody comes home in the evening, and most
 * people leave in the morning. Whenever somebody cannot get in or out, the
 * owners of the cars in the way are phoned. They come down, drive out to the
 * road, wait, and put their cars back where they were.
 *
 * The same arrangement is judged both ways. A spot deep inside is good for
 * somebody who leaves late, but not if half the lot has to make room when
 * they come home at eleven.
 */

import { findWay } from './way.js';
import { goingOut, homecoming } from './habits.js';
import { at } from '../core/clock.js';

/**
 * @typedef {import('../lot/lot.js').Lot} Lot
 * @typedef {import('../lot/make.js').Car} Car
 * @typedef {import('./habits.js').Arrangement} Arrangement
 * @typedef {import('./way.js').Parked} Parked
 * @typedef {object} Move
 * @property {'in' | 'out'} what
 * @property {string} car
 * @property {number} time
 * @property {number} spot
 * @property {number[]} way       cells, from the spot to the gate
 * @property {string[]} phoned    owners who had to come down, nearest to the gate first
 * @property {number} waited      minutes
 * @typedef {object} Night
 * @property {Move[]} moves       the evening, then the morning
 * @property {string[]} onTheRoad cars that found no spot
 */

/** Round guesses, in minutes. */
export const TIMINGS = {
  /** From the phone call until everybody is down at their cars. */
  comeDown: 5,
  /** To get one car out of the way. */
  perCar: 1,
  /** Calls before this time, or after `late`, wake people up. */
  early: at(7),
  late: at(22, 30),
};

/** @param {Lot} lot @param {readonly Car[]} cars @param {Arrangement} arrangement @returns {Night} */
export function runNight(lot, cars, arrangement) {
  checkArrangement(lot, cars, arrangement);
  /** @type {Parked} */
  const parked = new Array(lot.next.length).fill(undefined);
  /** @type {Move[]} */
  const moves = [];

  /** @param {'in' | 'out'} what @param {Car} car @param {number} time */
  const move = (what, car, time) => {
    const spot = arrangement.get(car.id);
    if (spot === undefined) return;
    const { cells, inTheWay } = findWay(lot, parked, spot);
    const waited = inTheWay.length === 0 ? 0 : TIMINGS.comeDown + TIMINGS.perCar * inTheWay.length;
    moves.push({ what, car: car.id, time, spot, way: cells, phoned: inTheWay, waited });
    parked[spot] = what === 'in' ? car.id : undefined;
  };
  for (const car of homecoming(cars)) move('in', car, car.returns);
  for (const car of goingOut(cars)) move('out', car, /** @type {number} */ (car.leaves));
  return { moves, onTheRoad: cars.filter((c) => !arrangement.has(c.id)).map((c) => c.id) };
}

/** @param {Lot} lot @param {readonly Car[]} cars @param {Arrangement} arrangement */
export function checkArrangement(lot, cars, arrangement) {
  const known = new Set(cars.map((c) => c.id));
  /** @type {Map<number, string>} */
  const taken = new Map();
  for (const [car, spot] of arrangement) {
    if (!known.has(car)) throw new Error(`There is no car called ${car}.`);
    if (!lot.spotNumber.has(spot)) throw new Error(`${car} is not on a parking spot.`);
    const other = taken.get(spot);
    if (other !== undefined) throw new Error(`${car} and ${other} are both on spot ${lot.spotNumber.get(spot)}.`);
    taken.set(spot, car);
  }
}

/**
 * @typedef {object} Bill             what the night cost everybody
 * @property {number} calls
 * @property {number} evening         calls while people came home
 * @property {number} morning
 * @property {number} woken           calls early in the morning or late at night
 * @property {number} blocked         times that somebody could not just drive
 * @property {number} waited          minutes, all together
 * @property {Map<string, number>} callsTo   how often each owner was phoned
 * @property {number} onTheRoad
 */

/** @param {Night} night @returns {Bill} */
export function addUp({ moves, onTheRoad }) {
  const bill = { calls: 0, evening: 0, morning: 0, woken: 0, blocked: 0, waited: 0, callsTo: new Map(), onTheRoad: onTheRoad.length };
  for (const { what, time, phoned, waited } of moves) {
    const calls = phoned.length;
    bill.calls += calls;
    bill[what === 'in' ? 'evening' : 'morning'] += calls;
    if (what === 'in' ? time >= TIMINGS.late : time < TIMINGS.early) bill.woken += calls;
    if (calls > 0) bill.blocked++;
    bill.waited += waited;
    for (const owner of phoned) bill.callsTo.set(owner, (bill.callsTo.get(owner) ?? 0) + 1);
  }
  return bill;
}

/** Who stands where just before a move. @param {Lot} lot @param {Night} night @param {number} at @returns {Parked} */
export function parkedBefore(lot, { moves }, at) {
  /** @type {Parked} */
  const parked = new Array(lot.next.length).fill(undefined);
  for (const { what, car, spot } of moves.slice(0, at)) parked[spot] = what === 'in' ? car : undefined;
  return parked;
}
