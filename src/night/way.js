/**
 * The way between a spot and the road. When there is no free way, the one
 * that disturbs the fewest owners is taken, and of those the shortest.
 */

import { CellHeap } from '../core/heap.js';

/**
 * @typedef {import('../lot/lot.js').Lot} Lot
 * @typedef {(string | undefined)[]} Parked   for each cell, the car that stands there
 * @typedef {object} Way
 * @property {number[]} cells     from the spot to the gate, both included
 * @property {string[]} inTheWay  cars that have to move, the one nearest to the gate first
 */

/** @param {Lot} lot @param {Parked} parked @param {number} spot @returns {Way} */
export function findWay(lot, parked, spot) {
  // One car in the way costs more than any detour.
  const perCar = lot.next.length + 1;
  const seen = new Uint8Array(lot.next.length);
  const from = new Int32Array(lot.next.length).fill(-1);
  const gates = new Set(lot.gates);
  const heap = new CellHeap();
  seen[spot] = 1;
  heap.push(spot, 0);
  for (let top = heap.pop(); top; top = heap.pop()) {
    const { cell, price } = top;
    if (gates.has(cell)) return trace(parked, from, cell);
    for (const to of /** @type {readonly number[]} */ (lot.next[cell])) {
      // The price of a cell does not depend on where you come from, so whoever gets there first is the cheapest.
      if (seen[to]) continue;
      seen[to] = 1;
      from[to] = cell;
      heap.push(to, price + 1 + (parked[to] === undefined ? 0 : perCar));
    }
  }
  throw new Error('There is no way from this spot to a gate.');
}

/** @param {Parked} parked @param {Int32Array} from @param {number} gate @returns {Way} */
function trace(parked, from, gate) {
  /** @type {number[]} */
  const cells = [];
  /** @type {string[]} */
  const inTheWay = [];
  for (let cell = gate; cell >= 0; cell = /** @type {number} */ (from[cell])) {
    const car = parked[cell];
    // The first cell of the way belongs to the car itself.
    if (car !== undefined && from[cell] !== -1) inTheWay.push(car);
    cells.push(cell);
  }
  return { cells: cells.reverse(), inTheWay };
}
