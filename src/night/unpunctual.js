import { at } from '../core/clock.js';
import { Random } from '../core/random.js';

/**
 * The same people on another night. Nobody comes home at exactly the same
 * minute twice. Mornings are steadier: offices and schools do not wait, so
 * people are off by a third as much.
 * @template {import('../lot/make.js').Car} T
 * @param {readonly T[]} cars
 * @param {number} minutes  how far off people usually are in the evening
 * @param {number} night    another number is another night
 * @param {number} [mornings]  how far off they are in the morning, if that is not a third
 * @returns {T[]}
 */
export function anotherNight(cars, minutes, night, mornings = minutes / 3) {
  if (![minutes, mornings].every((m) => m >= 0 && m <= 240)) throw new Error('People can be between 0 and 240 minutes off.');
  if (minutes === 0 && mornings === 0) return [...cars];
  const random = new Random(night * 104729 + 17);
  // A bell of this kind is off by 0.71 on average.
  const off = (/** @type {number} */ usual) => Math.round(random.bell() * 1.41 * usual);
  return cars.map((car) => ({
    ...car,
    returns: clamp(car.returns + off(minutes), at(15), at(23, 59)),
    leaves: car.leaves === null ? null : clamp(car.leaves + off(mornings), at(4), at(13)),
  }));
}

/** @param {number} n @param {number} low @param {number} high */
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
