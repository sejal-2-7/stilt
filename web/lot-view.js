import { letter } from '../src/lot/make.js';
import { svg } from './svg.js';

/**
 * @typedef {import('../src/lot/lot.js').Lot} Lot
 * @typedef {import('../src/lot/make.js').Car} Car
 * @typedef {import('../src/night/way.js').Parked} Parked
 * @typedef {import('../src/night/night.js').Move} Move
 */

const WIDE = 10;

/** @type {Record<string, string>} */
const PAINT = { white: '#f7f8fa', silver: '#c3c9d3', grey: '#828b9c', red: '#b5313a', blue: '#33558f', brown: '#84664f' };

/** Draws a lot and the cars on it. */
export class LotView {
  /** @param {SVGSVGElement} target @param {{car: (id: string) => void, spot: (cell: number) => void}} choose */
  constructor(target, choose) {
    this.target = target;
    this.choose = choose;
    /** @type {Map<string, SVGGElement>} */
    this.cars = new Map();
    /** @type {Map<number, SVGGElement>} */
    this.spots = new Map();
    this.way = svg('path', { class: 'way' });
    this.tall = WIDE;
    this.width = 0;
  }

  /** @param {Lot} lot @param {readonly Car[]} cars */
  draw(lot, cars) {
    // Cars are twice as long as wide. Only lots with cars facing both ways need square cells.
    const square = lot.rows.some((r) => r.includes('-'));
    this.tall = square ? WIDE : WIDE * 1.9;
    this.width = lot.width;
    const floor = [];
    const marks = [];
    this.spots = new Map();
    const cells = lot.rows.join('');
    for (let cell = 0; cell < cells.length; cell++) {
      const what = cells[cell] ?? ' ';
      if (what === ' ') continue;
      const { x, y } = this.corner(cell);
      const box = { x, y, width: WIDE, height: this.tall };
      if (what === 'G') {
        floor.push(svg('rect', { ...box, class: 'lane' }, [svg('title', {}, ['Gate to the road'])]));
        marks.push(svg('text', { class: 'gate-name', x: x + WIDE / 2, y: y + this.tall * 0.86 }, ['Gate']));
        marks.push(svg('path', { class: 'barrier', d: `M${x + 0.6} ${y + this.tall * 0.66}h${WIDE - 1.2}` }));
        continue;
      }
      // A hair wider, so that no light shines between the cells.
      floor.push(svg('rect', { ...box, width: WIDE + 0.15, height: this.tall + 0.15, class: what === '.' ? 'lane' : 'floor' }));
      const number = lot.spotNumber.get(cell);
      if (number !== undefined) {
        const spot = svg('g', {}, [
          svg('rect', { ...box, class: 'spot' }),
          svg('text', { class: 'number', x: x + WIDE / 2, y: y + this.tall / 2 + 1.2 }, [String(number)]),
        ]);
        const pick = () => spot.classList.contains('choosable') && this.choose.spot(cell);
        spot.addEventListener('click', pick);
        spot.addEventListener('keydown', (e) => pressed(e) && pick());
        this.spots.set(cell, spot);
      } else if (what === '#') marks.push(svg('rect', { class: 'pillar', x: x + 2, y: y + this.tall / 2 - 3, width: 6, height: 6 }));
      else if (what !== '.') {
        marks.push(svg('rect', { class: 'lift', x: x + 0.8, y: y + 2, width: WIDE - 1.6, height: this.tall - 4 }));
        marks.push(svg('text', { class: 'lift-name', x: x + WIDE / 2, y: y + this.tall / 2 }, [letter(Number(what))]));
      }
    }
    this.cars = new Map(cars.map((car) => [car.id, this.#car(car)]));
    this.target.setAttribute('viewBox', `-1 -1 ${lot.width * WIDE + 2} ${lot.height * this.tall + 2}`);
    this.target.replaceChildren(
      svg('defs', {}, [
        svg('pattern', { id: 'stripes', width: 3, height: 3, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, [
          svg('rect', { width: 3, height: 3, fill: '#ffcf24' }),
          svg('rect', { width: 1.5, height: 3, fill: '#111' }),
        ]),
      ]),
      ...floor,
      ...this.spots.values(),
      ...marks,
      this.way,
      ...this.cars.values(),
    );
    this.cells = cells;
  }

  /** @param {Car} car */
  #car({ id, colour }) {
    const long = WIDE * 1.9 * 0.86;
    const scale = this.tall === WIDE ? 0.58 : 1;
    const body = svg('g', { class: 'shape', transform: `scale(${scale})` }, [
      svg('rect', { class: 'ring', x: -4.7, y: -long / 2 - 0.8, width: 9.4, height: long + 1.6, rx: 2.6 }),
      svg('rect', { class: 'body', x: -3.8, y: -long / 2, width: 7.6, height: long, rx: 2, fill: PAINT[colour] ?? '#fff' }),
      svg('rect', { class: 'glass', x: -2.9, y: -long / 2 + 3.6, width: 5.8, height: 2.6, rx: 0.8 }),
      svg('rect', { class: 'glass', x: -2.9, y: long / 2 - 4, width: 5.8, height: 1.8, rx: 0.7 }),
    ]);
    const car = svg('g', { class: 'car', tabindex: 0, role: 'button', 'aria-label': `Car ${id}`, 'data-car': id }, [
      svg('title', {}, [id]),
      body,
      svg('text', { class: 'turn', y: 0.6 }),
    ]);
    car.addEventListener('click', () => this.choose.car(id));
    car.addEventListener('keydown', (e) => pressed(e) && this.choose.car(id));
    return car;
  }

  /** @param {number} cell */
  corner(cell) {
    return { x: (cell % this.width) * WIDE, y: Math.floor(cell / this.width) * this.tall };
  }

  /** @param {number} cell */
  #middle(cell) {
    const { x, y } = this.corner(cell);
    return { x: x + WIDE / 2, y: y + this.tall / 2 };
  }

  /**
   * Puts the cars where they are at one moment, with the move that is about to happen.
   * @param {Parked} parked @param {Move | undefined} move @param {string | undefined} chosen @param {boolean} moving
   */
  show(parked, move, chosen, moving) {
    /** @type {Map<string, number>} */
    const places = new Map();
    parked.forEach((car, cell) => car !== undefined && places.set(car, cell));
    if (move) places.set(move.car, move.spot);
    for (const [id, car] of this.cars) {
      const cell = places.get(id);
      const turn = move ? move.phoned.indexOf(id) : -1;
      car.classList.toggle('in-the-way', turn >= 0);
      car.classList.toggle('moving', move?.car === id);
      car.classList.toggle('chosen', chosen === id);
      car.style.display = cell === undefined ? 'none' : '';
      if (cell === undefined) continue;
      const { x, y } = this.#middle(cell);
      car.setAttribute('transform', `translate(${x} ${y})`);
      car.querySelector('.shape')?.setAttribute('transform', `${this.tall === WIDE ? 'scale(0.58)' : ''}${this.cells?.[cell] === '-' ? ' rotate(90)' : ''}`);
      const label = car.lastElementChild;
      if (label) label.textContent = turn >= 0 ? String(turn + 1) : '';
    }
    for (const spot of this.spots.values()) {
      spot.classList.toggle('choosable', moving);
      if (moving) {
        spot.setAttribute('tabindex', '0');
        spot.setAttribute('role', 'button');
        spot.setAttribute('aria-label', `Spot ${spot.textContent}`);
      } else for (const name of ['tabindex', 'role', 'aria-label']) spot.removeAttribute(name);
    }
    const line = (move?.way ?? []).map((cell) => this.#middle(cell)).map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`);
    this.way.setAttribute('d', line.join(''));
  }
}

/** @param {KeyboardEvent} event */
function pressed(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return false;
  event.preventDefault();
  return true;
}
