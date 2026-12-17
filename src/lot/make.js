import { at } from '../core/clock.js';
import { Random } from '../core/random.js';
import { readLot } from './lot.js';

/**
 * @typedef {import('./lot.js').Lot} Lot
 * @typedef {object} Car
 * @property {string} id              the flat it belongs to, such as A-402
 * @property {number} building
 * @property {string} colour
 * @property {number} returns         when it comes home in the evening
 * @property {number | null} leaves   when it goes out in the morning, or never
 * @typedef {{name: string, lot: Lot, cars: Car[]}} Society  an Indian word for the people of a housing complex
 */

/**
 * @typedef {'building' | 'pair' | 'deep' | 'complex'} Size
 * @type {Record<Size, {pairs: number, groups: number, across: number, above: number, below: number}>}
 */
export const SIZES = {
  building: { pairs: 0, groups: 2, across: 4, above: 3, below: 2 },
  pair: { pairs: 1, groups: 3, across: 4, above: 3, below: 2 },
  deep: { pairs: 1, groups: 3, across: 4, above: 5, below: 4 },
  complex: { pairs: 4, groups: 4, across: 4, above: 3, below: 2 },
};

/** How full the lot is when nobody says otherwise. */
const FULL = 0.94;

const NAMES = ['Gulmohar Heights', 'Neem Residency', 'Amaltas Towers', 'Kadamba Enclave', 'Parijat Gardens', 'Ashoka Greens'];

/** What people drive: mostly white and silver. */
const COLOURS = ['white', 'white', 'white', 'white', 'silver', 'silver', 'silver', 'grey', 'grey', 'red', 'blue', 'brown'];

/** When people go out: how many in a hundred, around what time, and how widely spread. @type {[number, number, number][]} */
const MORNINGS = [
  [12, at(6, 10), 25],
  [18, at(7, 20), 15],
  [42, at(8, 50), 40],
  [13, at(10, 30), 45],
];

/**
 * Makes up a housing society. The same size and seed always give the same one.
 * @param {{size?: Size, seed?: number, cars?: number}} [options]
 * @returns {Society}
 */
export function makeSociety({ size = 'pair', seed = 1, cars: wanted } = {}) {
  const shape = SIZES[size];
  if (!shape) throw new Error(`There is no size called "${size}". Use building, pair, deep or complex.`);
  const lot = readLot(drawLot(shape));
  const count = wanted ?? Math.round(lot.spots.length * FULL);
  if (!Number.isInteger(count) || count < 1 || count > lot.spots.length) {
    throw new Error(`The number of cars must be a whole number from 1 to ${lot.spots.length}.`);
  }
  const random = new Random(seed * 6007 + shape.pairs + (shape.above - 3) * 50);
  const buildings = [...lot.lifts.keys()].sort((a, b) => a - b);
  const flats = buildings.flatMap((building) => {
    const floors = Math.ceil((count / buildings.length) * 0.3) + 2;
    return Array.from({ length: floors * 4 }, (_, i) => ({ building, id: `${letter(building)}-${Math.floor(i / 4) + 1}0${(i % 4) + 1}` }));
  });
  const cars = random.shuffle(flats).slice(0, count).map(({ id, building }) => ({
    id,
    building,
    colour: random.pick(COLOURS),
    returns: Math.round(clamp(at(19, 45) + random.bell() * 75, at(16), at(23, 55))),
    leaves: morning(random),
  }));
  cars.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { name: NAMES[seed % NAMES.length] ?? 'Gulmohar Heights', lot, cars };
}

/** @param {Random} random */
function morning(random) {
  let dice = random.next() * 100;
  for (const [share, around, spread] of MORNINGS) {
    dice -= share;
    if (dice < 0) return Math.round(clamp(around + random.bell() * spread, at(5), at(12)));
  }
  return null;
}

/** The letter people use for a building: A for 1. @param {number} building */
export const letter = (building) => String.fromCharCode(64 + building);

/**
 * Draws the space under the buildings. Each building has a lane through the
 * middle, with cars a few deep on either side of it, and pillars in between.
 * @param {typeof SIZES[Size]} shape
 */
export function drawLot({ pairs, groups, across, above, below }) {
  /** @param {number} building @param {number} row */
  const line = (building, row) => {
    if (row === above) return '.'.repeat(groups * across + groups - 1);
    const pillars = Array.from({ length: groups - 1 }, () => '#');
    if (row === above + 1) pillars[(groups - 2) >> 1] = String(building);
    return Array.from({ length: groups }, (_, g) => '|'.repeat(across) + (pillars[g] ?? '')).join('');
  };
  const rows = Array.from({ length: above + 1 + below }, (_, i) => i);
  if (pairs === 0) return rows.map((r) => line(1, r) + (r === above ? 'G' : ''));

  const width = groups * across + groups - 1;
  /** @type {string[]} */
  const drawing = [];
  for (let pair = 0; pair < pairs; pair++) {
    for (const r of rows) drawing.push(`${line(pair * 2 + 1, r)}.${line(pair * 2 + 2, r)}`);
    drawing.push(' '.repeat(width) + '.');
  }
  drawing.push(' '.repeat(width) + 'G');
  return drawing;
}

/** @param {number} n @param {number} low @param {number} high */
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
