/**
 * A parking lot, read from a drawing made of characters:
 *
 *   |  a spot where the car faces up or down the drawing
 *   -  a spot where the car faces left or right
 *   .  a lane
 *   G  a gate to the road
 *   1  the lift of building 1 (up to 9)
 *   #  a pillar or a wall, and a space is nothing at all
 *
 * A car takes up one character. It can only leave a spot the way it faces,
 * and it can turn on a lane. Spots in a row, one behind another, are what
 * this project is about: the car at the back needs all the others to move.
 */

/**
 * @typedef {object} Lot
 * @property {string[]} rows
 * @property {number} width
 * @property {number} height
 * @property {number[]} spots             cells where a car may stand, in reading order
 * @property {Map<number, number>} spotNumber   cell to the number painted on it, from 1
 * @property {number[]} gates
 * @property {Map<number, number>} lifts  building number to cell
 * @property {readonly (readonly number[])[]} next   cells a car can drive to from each cell
 */

export const LANE = '.';
export const GATE = 'G';
const SPOTS = '|-';

/** @param {readonly string[]} drawing @returns {Lot} */
export function readLot(drawing) {
  if (drawing.length === 0) throw new Error('The drawing is empty.');
  const width = Math.max(...drawing.map((r) => r.length));
  const height = drawing.length;
  if (width * height > 40_000) throw new Error('The drawing is too large. 40,000 characters is the most.');
  const rows = drawing.map((r) => r.padEnd(width));
  const cells = rows.join('');

  /** @type {number[]} */
  const spots = [];
  /** @type {number[]} */
  const gates = [];
  /** @type {Map<number, number>} */
  const lifts = new Map();
  [...cells].forEach((what, cell) => {
    const where = `line ${Math.floor(cell / width) + 1}, place ${(cell % width) + 1}`;
    if (SPOTS.includes(what)) spots.push(cell);
    else if (what === GATE) gates.push(cell);
    else if (what >= '1' && what <= '9') {
      if (lifts.has(Number(what))) throw new Error(`Building ${what} has a second lift at ${where}.`);
      lifts.set(Number(what), cell);
    } else if (!'.# '.includes(what)) throw new Error(`"${what}" at ${where} means nothing in a drawing.`);
  });
  if (gates.length === 0) throw new Error('The drawing has no gate. Mark it with G.');
  if (spots.length === 0) throw new Error('The drawing has no spots. Mark them with | or -.');

  const upright = (/** @type {number} */ cell) => '|.G'.includes(cells[cell] ?? ' ');
  const level = (/** @type {number} */ cell) => '-.G'.includes(cells[cell] ?? ' ');
  const next = Array.from({ length: width * height }, (_, cell) => {
    /** @type {number[]} */
    const to = [];
    const x = cell % width;
    if (upright(cell)) {
      if (cell >= width && upright(cell - width)) to.push(cell - width);
      if (cell + width < cells.length && upright(cell + width)) to.push(cell + width);
    }
    if (level(cell)) {
      if (x > 0 && level(cell - 1)) to.push(cell - 1);
      if (x < width - 1 && level(cell + 1)) to.push(cell + 1);
    }
    return to;
  });

  const lot = { rows, width, height, spots, spotNumber: new Map(spots.map((c, i) => [c, i + 1])), gates, lifts, next };
  const reached = new Set(gates);
  for (const cell of reached) for (const to of next[cell] ?? []) reached.add(to);
  const cut = spots.find((c) => !reached.has(c));
  if (cut !== undefined) {
    throw new Error(`Spot ${lot.spotNumber.get(cut)} (line ${Math.floor(cut / width) + 1}, place ${(cut % width) + 1}) cannot be reached from a gate.`);
  }
  return lot;
}

/** Steps on foot between two cells, going round nothing. @param {Lot} lot @param {number} a @param {number} b */
export function onFoot({ width }, a, b) {
  return Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width));
}
