import { Random } from '../../src/core/random.js';
import { readLot } from '../../src/lot/lot.js';

/**
 * A small random lot that no architect would draw: lanes that go nowhere,
 * spots in the middle, several gates. Every spot can be reached.
 * @param {number} seed
 */
export function oddLot(seed) {
  const random = new Random(seed + 900);
  const width = random.whole(2, 6);
  const height = random.whole(3, 7);
  // Cells often copy a neighbour, which makes rows of spots and stretches of lane.
  /** @type {string[]} */
  const cells = [];
  for (let i = 0; i < width * height; i++) {
    const above = cells[i - width];
    const before = i % width ? cells[i - 1] : undefined;
    if (above === '|' && random.next() < 0.6) cells.push('|');
    else if (before && '-.'.includes(before) && random.next() < 0.6) cells.push(before);
    else cells.push(random.pick([...'|||-....#']));
  }
  for (let i = random.whole(1, 2); i > 0; i--) {
    const lanes = cells.flatMap((c, at) => (c === '.' ? [at] : []));
    cells[lanes.length ? random.pick(lanes) : 0] = 'G';
  }
  for (;;) {
    const drawing = Array.from({ length: height }, (_, y) => cells.slice(y * width, (y + 1) * width).join(''));
    try {
      return readLot(drawing);
    } catch (error) {
      const cut = /line (\d+), place (\d+)\) cannot be reached/.exec(String(error));
      if (!cut) return readLot(['|', 'G']); // nothing but pillars
      cells[(Number(cut[1]) - 1) * width + Number(cut[2]) - 1] = '#';
    }
  }
}

/**
 * @param {import('../../src/lot/lot.js').Lot} lot @param {number} seed @param {number} [most]
 * @returns {import('../../src/lot/make.js').Car[]}
 */
export function oddCars(lot, seed, most = lot.spots.length) {
  const random = new Random(seed + 31);
  return Array.from({ length: random.whole(1, Math.max(1, most)) }, (_, i) => ({
    id: `A-${i + 1}`,
    building: 1,
    colour: 'white',
    // Few different times, so that ties happen.
    returns: 1080 + random.whole(0, 20),
    leaves: random.next() < 0.2 ? null : 420 + random.whole(0, 20),
  }));
}

/** Puts every car on a random spot. @param {import('../../src/lot/lot.js').Lot} lot @param {{id: string}[]} cars @param {number} seed */
export function anyhow(lot, cars, seed) {
  const spots = new Random(seed + 7).shuffle([...lot.spots]);
  return new Map(cars.flatMap((c, i) => (spots[i] === undefined ? [] : [/** @type {[string, number]} */ ([c.id, spots[i]])])));
}
