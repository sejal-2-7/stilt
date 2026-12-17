/**
 * Reading and writing a lot, its cars and, if somebody has arranged them by
 * hand, who stands where. The drawing is kept as text, so a lot can be drawn
 * in any editor.
 */

import { letter } from './make.js';
import { readLot } from './lot.js';

/**
 * @typedef {import('./make.js').Society} Society
 * @typedef {import('./make.js').Car} Car
 * @typedef {import('../night/habits.js').Arrangement} Arrangement
 */

const FORMAT = 'stilt-lot';
const VERSION = 1;
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const PAINTS = ['white', 'silver', 'grey', 'red', 'blue', 'brown'];

/** @param {Society} society @param {Arrangement} [arrangement] */
export function societyToText({ name, lot, cars }, arrangement) {
  return (
    JSON.stringify(
      {
        format: FORMAT,
        version: VERSION,
        name,
        drawing: lot.rows.map((r) => r.trimEnd()),
        cars: cars.map(({ returns, leaves, building, ...car }) => {
          const spot = arrangement && lot.spotNumber.get(arrangement.get(car.id) ?? -1);
          return { ...car, building: letter(building), returns: write(returns), leaves: leaves === null ? null : write(leaves), ...(spot ? { spot } : {}) };
        }),
      },
      null,
      1,
    ) + '\n'
  );
}

/** @param {string} text @returns {{society: Society, arrangement: Arrangement | undefined}} */
export function societyFromText(text) {
  /** @type {any} */
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (typeof data !== 'object' || data === null || data.format !== FORMAT) throw new Error('This is not a Stilt file.');
  if (data.version !== VERSION) throw new Error(`This file is version ${String(data.version)}. Only version ${VERSION} can be read.`);
  if (!Array.isArray(data.drawing) || !data.drawing.every((/** @type {unknown} */ r) => typeof r === 'string')) throw new Error('"drawing" must be a list of lines.');
  if (!Array.isArray(data.cars) || data.cars.length === 0) throw new Error('"cars" must be a list with at least one car.');
  const lot = readLot(data.drawing);
  if (data.cars.length > 20_000) throw new Error('20,000 cars is the most.');

  /** @type {Set<string>} */
  const ids = new Set();
  /** @type {Arrangement} */
  const arrangement = new Map();
  /** @type {Map<number, string>} */
  const taken = new Map();
  /** @type {Car[]} */
  const cars = data.cars.map((/** @type {any} */ car, /** @type {number} */ i) => {
    const where = `cars[${i}]`;
    if (typeof car !== 'object' || car === null) throw new Error(`${where} must be an object.`);
    const { id, building, colour = 'white', spot } = car;
    if (typeof id !== 'string' || id.length === 0 || id.length > 20) throw new Error(`${where}.id must be text of 1 to 20 characters.`);
    if (ids.has(id)) throw new Error(`Two cars are called ${id}.`);
    ids.add(id);
    if (typeof building !== 'string' || !/^[A-I]$/.test(building)) throw new Error(`${where}.building must be a letter from A to I.`);
    if (!PAINTS.includes(colour)) throw new Error(`${where}.colour must be one of ${PAINTS.join(', ')}.`);
    if (spot !== undefined) {
      const cell = Number.isInteger(spot) ? lot.spots[spot - 1] : undefined;
      if (cell === undefined) throw new Error(`${where}.spot must be a number from 1 to ${lot.spots.length}.`);
      if (taken.has(cell)) throw new Error(`${id} and ${taken.get(cell)} are both on spot ${spot}.`);
      taken.set(cell, id);
      arrangement.set(id, cell);
    }
    return { id, building: building.charCodeAt(0) - 64, colour, returns: read(car.returns, `${where}.returns`), leaves: car.leaves === null ? null : read(car.leaves, `${where}.leaves`) };
  });
  const name = typeof data.name === 'string' && data.name.length > 0 && data.name.length <= 80 ? data.name : 'Unnamed lot';
  return { society: { name, lot, cars }, arrangement: arrangement.size > 0 ? arrangement : undefined };
}

/** @param {number} time */
const write = (time) => `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;

/** @param {unknown} value @param {string} where */
function read(value, where) {
  const match = typeof value === 'string' ? TIME.exec(value) : null;
  if (!match) throw new Error(`${where} must be a time such as "08:50".`);
  return Number(match[1]) * 60 + Number(match[2]);
}
