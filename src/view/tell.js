/** Says what happened in plain sentences, for the page and the command line. */

import { clock } from '../core/clock.js';
import { TIMINGS } from '../night/night.js';

/**
 * @typedef {import('../night/night.js').Move} Move
 * @typedef {import('../night/night.js').Bill} Bill
 * @typedef {import('../lot/make.js').Car} Car
 */

/** @param {number} n @param {string} one @param {string} [many] */
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

/** The night in one line. @param {Bill} bill */
export function tellNight(bill) {
  if (bill.calls === 0 && bill.onTheRoad > 0) return `Nobody was phoned, but ${count(bill.onTheRoad, 'car')} stood on the road.`;
  if (bill.calls === 0) return 'Nobody was phoned. Everybody just drove in and out.';
  return `${count(bill.calls, 'phone call')} to get everybody in and out.`;
}

/** What the line above leaves out. @param {Bill} bill @param {number} cars */
export function tellMore(bill, cars) {
  const parts = [];
  if (bill.calls > 0) {
    parts.push(`${bill.blocked === 1 ? 'Once' : count(bill.blocked, 'time')}, somebody could not just drive. They waited ${count(bill.waited, 'minute')} between them.`);
    parts.push(
      bill.evening === 0
        ? 'All of it was in the morning.'
        : bill.morning === 0
          ? 'All of it was in the evening.'
          : `${count(bill.evening, 'call')} came in the evening and ${bill.morning.toLocaleString('en-IN')} in the morning.`,
    );
    if (bill.woken > 0) parts.push(`${count(bill.woken, 'call')} came before ${clock(TIMINGS.early)} or after ${clock(TIMINGS.late)}.`);
  }
  if (bill.onTheRoad > 0) {
    parts.push(`${bill.onTheRoad.toLocaleString('en-IN')} of ${count(cars, 'car')} found no spot, because the first ones had shut off the rest.`);
  }
  return parts.join(' ');
}

/** @param {Move} move */
export function tellMove({ what, car, phoned, waited }) {
  const start = what === 'in' ? `${car} comes home` : `${car} goes out`;
  if (phoned.length === 0) return `${start}.`;
  return `${start}. ${list(phoned)} ${phoned.length === 1 ? 'is' : 'are'} in the way. Waited ${count(waited, 'minute')}.`;
}

/** @param {Car} car */
export function tellCar({ returns, leaves }) {
  return `Comes home at ${clock(returns)}, ${leaves === null ? 'and stays in all morning' : `goes out at ${clock(leaves)}`}.`;
}

/** @param {readonly string[]} names */
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
