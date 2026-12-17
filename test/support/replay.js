import assert from 'node:assert/strict';

/**
 * Drives every car of a night by hand, one cell at a time, and complains as
 * soon as two cars are in the same place or a car goes where it cannot. It
 * shares nothing with the program except the list of moves.
 * @param {import('../../src/lot/lot.js').Lot} lot
 * @param {import('../../src/night/night.js').Night} night
 */
export function replay(lot, { moves }) {
  /** @type {Map<number, string>} */
  const stands = new Map();
  const cellOf = (/** @type {string} */ car) => [...stands].find(([, c]) => c === car)?.[0];

  /** @param {string} car @param {number[]} cells */
  const drive = (car, cells) => {
    cells.forEach((cell, i) => {
      const before = cells[i - 1];
      if (before !== undefined) assert.ok(canDrive(lot, before, cell), `${car} cannot drive from ${before} to ${cell}`);
      assert.ok(!stands.has(cell), `${car} hits ${stands.get(cell)}`);
    });
  };

  let time = 0;
  let morning = false;
  for (const { what, car, spot, way, phoned, time: now } of moves) {
    if (what === 'out' && !morning) {
      morning = true;
      time = 0;
    }
    assert.ok(now >= time && (what === 'out') === morning);
    time = now;
    assert.equal(way[0], spot);
    assert.ok(lot.gates.includes(way.at(-1) ?? -1));
    // Each phoned car drives out along the rest of the way, and waits on the road.
    const waiting = phoned.map((owner) => {
      const at = cellOf(owner);
      assert.ok(at !== undefined && way.includes(at) && owner !== car);
      stands.delete(at);
      const rest = way.slice(way.indexOf(at));
      drive(owner, rest);
      return { owner, at, rest };
    });
    if (what === 'out') {
      assert.equal(stands.get(spot), car);
      stands.delete(spot);
      drive(car, way);
    } else {
      drive(car, [...way].reverse());
      stands.set(spot, car);
    }
    for (const { owner, at, rest } of waiting.reverse()) {
      drive(owner, [...rest].reverse());
      stands.set(at, owner);
    }
  }
  return stands;
}

/** Written again from the rules, not taken from the program. @param {import('../../src/lot/lot.js').Lot} lot @param {number} a @param {number} b */
function canDrive({ rows, width }, a, b) {
  const [ax, ay, bx, by] = [a % width, Math.floor(a / width), b % width, Math.floor(b / width)];
  const both = [rows[ay]?.[ax], rows[by]?.[bx]];
  if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return false;
  const along = ax === bx ? '|' : '-';
  return both.every((c) => c === '.' || c === 'G' || c === along);
}
