import { clock } from '../src/core/clock.js';
import { societyFromText, societyToText } from '../src/lot/file.js';
import { makeSociety, SIZES } from '../src/lot/make.js';
import { HABITS, parkByHabit } from '../src/night/habits.js';
import { addUp, parkedBefore, runNight } from '../src/night/night.js';
import { anotherNight } from '../src/night/unpunctual.js';
import { count, tellCar, tellMore, tellMove, tellNight } from '../src/view/tell.js';
import { LotView } from './lot-view.js';
import { svg } from './svg.js';

/**
 * @typedef {import('../src/lot/make.js').Society} Society
 * @typedef {import('../src/night/habits.js').Arrangement} Arrangement
 * @typedef {import('../src/night/habits.js').Habit} Habit
 * @typedef {{society: Society, cars: Society['cars'], spots: Arrangement, night: import('../src/night/night.js').Night, bill: import('../src/night/night.js').Bill}} Now
 */

/** @template {Element} T @param {string} id @param {new () => T} type @returns {T} */
function get(id, type) {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`The page has no ${id}.`);
  return element;
}

const page = {
  size: get('size', HTMLSelectElement),
  seed: get('seed', HTMLInputElement),
  habit: get('habit', HTMLSelectElement),
  off: get('off', HTMLSelectElement),
  another: get('another', HTMLButtonElement),
  file: get('file', HTMLInputElement),
  headline: get('headline', HTMLElement),
  detail: get('detail', HTMLElement),
  clock: get('clock', HTMLElement),
  happening: get('happening', HTMLElement),
  ticks: get('ticks', SVGSVGElement),
  slider: get('slider', HTMLInputElement),
  previous: get('previous', HTMLButtonElement),
  next: get('next', HTMLButtonElement),
  wanted: get('wanted', HTMLInputElement),
  carName: get('car-name', HTMLElement),
  carText: get('car-text', HTMLElement),
  move: get('move', HTMLButtonElement),
  register: get('register', HTMLOListElement),
};

const view = new LotView(get('lot', SVGSVGElement), { car: chooseCar, spot: moveTo });

const state = {
  /** @type {Society | undefined} */ society: undefined,
  /** Spots chosen by hand, if any. @type {Arrangement | undefined} */ byHand: undefined,
  /** @type {Now | undefined} */ now: undefined,
  night: 1,
  at: 0,
  /** @type {string | undefined} */ chosen: undefined,
  moving: false,
  /** What the last change by hand did. */ change: '',
};

/** @param {Society} society @returns {Now} */
function playNight(society) {
  const cars = anotherNight(society.cars, Number(page.off.value), state.night);
  const byHand = page.habit.value === 'hand' ? state.byHand : undefined;
  const spots = byHand ?? parkByHabit(society.lot, cars, /** @type {Habit} */ (page.habit.value));
  const night = runNight(society.lot, cars, spots);
  return { society, cars, spots, night, bill: addUp(night) };
}

function needNow() {
  if (!state.now) throw new Error('Nobody has parked yet.');
  return state.now;
}

/** Works the night out again and shows it. @param {{stay?: boolean}} [options]  stay keeps the moment that is on show */
function refresh({ stay = false } = {}) {
  if (!state.society) return;
  const now = playNight(state.society);
  state.now = now;
  const { bill, night } = now;
  page.headline.textContent = tellNight(bill);
  page.detail.textContent = [state.change, tellMore(bill, now.cars.length)].filter(Boolean).join(' ');
  page.another.disabled = page.off.value === '0';
  showTicks();
  page.register.replaceChildren(
    ...night.moves.flatMap((move, i) => {
      if (move.phoned.length === 0) return [];
      const button = make('button', { type: 'button', 'data-at': String(i) }, [make('span', {}, [clock(move.time)]), make('span', {}, [tellMove(move)])]);
      button.addEventListener('click', () => showMoment(i));
      return [make('li', {}, [button])];
    }),
  );
  if (bill.calls === 0) page.register.append(make('li', { class: 'none' }, ['Nobody had to phone anybody.']));
  const first = night.moves.findIndex((m) => m.phoned.length > 0);
  showMoment(stay ? Math.min(state.at, night.moves.length) : first >= 0 ? first : evenings());
}

/** How many moves belong to the evening. */
const evenings = () => needNow().night.moves.filter((m) => m.what === 'in').length;

/** @param {number} at */
function showMoment(at) {
  const { society, night } = needNow();
  state.at = at;
  const move = night.moves[at];
  page.slider.max = String(night.moves.length);
  page.slider.value = String(at);
  page.clock.textContent = move ? clock(move.time) : 'Noon';
  page.happening.textContent = move ? tellMove(move) : 'Everybody who goes out has gone.';
  page.slider.setAttribute('aria-valuetext', `${page.clock.textContent}. ${page.happening.textContent}`);
  view.show(parkedBefore(society.lot, night, at), move, state.chosen, state.moving);
  for (const button of page.register.querySelectorAll('button')) {
    const here = button.dataset.at === String(at);
    if (here) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
    if (here) scrollInside(page.register, button);
  }
  page.previous.disabled = !night.moves.some((m, i) => i < at && m.phoned.length > 0);
  page.next.disabled = !night.moves.some((m, i) => i > at && m.phoned.length > 0);
  remember();
}

/** Scrolls the list, but never the page. @param {HTMLElement} list @param {HTMLElement} item */
function scrollInside(list, item) {
  const top = item.offsetTop - list.offsetTop;
  if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 3;
}

/** One bar for each move, as tall as the number of calls. */
function showTicks() {
  const { night } = needNow();
  const most = Math.max(3, ...night.moves.map((m) => m.phoned.length));
  page.ticks.setAttribute('viewBox', `0 0 ${Math.max(1, night.moves.length)} ${most}`);
  page.ticks.replaceChildren(
    svg('rect', { class: 'night', x: 0, y: most - 0.06, width: night.moves.length, height: 0.06 }),
    ...night.moves.flatMap((m, i) =>
      m.phoned.length ? [svg('rect', { class: m.what, x: i + 0.1, width: 0.8, y: most - m.phoned.length, height: m.phoned.length })] : [],
    ),
  );
}

/* One car */

/** @param {string} id */
function chooseCar(id) {
  if (state.moving && state.chosen && state.chosen !== id) {
    const spot = needNow().spots.get(id);
    if (spot !== undefined) return moveTo(spot);
  }
  state.chosen = id;
  state.moving = false;
  showCar();
  showMoment(state.at);
}

function showCar() {
  const { cars, spots, society, bill } = needNow();
  const car = cars.find((c) => c.id === state.chosen);
  page.move.hidden = !car;
  page.move.setAttribute('aria-pressed', String(state.moving));
  page.move.textContent = state.moving ? 'Now choose a spot or a car to swap with' : 'Move this car';
  if (!car) {
    state.chosen = undefined;
    page.wanted.value = '';
    page.carName.textContent = 'Choose a car';
    page.carText.textContent = 'Choose one in the lot, or type its flat. Then you can move it and see what that does to the calls.';
    return;
  }
  const spot = society.lot.spotNumber.get(spots.get(car.id) ?? -1);
  const phoned = bill.callsTo.get(car.id) ?? 0;
  page.wanted.value = car.id;
  page.carName.textContent = `${car.id}, ${spot ? `spot ${spot}` : 'on the road'}`;
  page.carText.textContent = `${tellCar(car)}\n${phoned ? `The owner is phoned ${phoned === 1 ? 'once' : count(phoned, 'time')}.` : 'The owner is never phoned.'}`;
}

/** Puts the chosen car on a spot. A car that stands there goes the other way. @param {number} cell */
function moveTo(cell) {
  const { spots, society, bill } = needNow();
  const id = state.chosen;
  if (!id) return;
  const from = spots.get(id);
  if (from === cell) return;
  const changed = new Map(spots);
  const other = [...spots].find(([, spot]) => spot === cell)?.[0];
  if (other !== undefined) {
    if (from === undefined) changed.delete(other);
    else changed.set(other, from);
  }
  changed.set(id, cell);
  state.byHand = changed;
  state.moving = false;
  page.habit.querySelector('option[value="hand"]')?.removeAttribute('hidden');
  page.habit.value = 'hand';
  const before = bill.calls;
  const after = addUp(runNight(society.lot, needNow().cars, changed)).calls;
  const difference = after === before ? 'That changed nothing.' : `${count(Math.abs(after - before), 'call')} ${after < before ? 'fewer' : 'more'} than before.`;
  state.change = `${id} ${other === undefined ? `moved to spot ${society.lot.spotNumber.get(cell)}` : `swapped with ${other}`}. ${difference}`;
  refresh({ stay: true });
  showCar();
}

/* Choosing a lot */

/** @param {{stay?: boolean}} [options] */
function build(options) {
  try {
    if (page.size.value !== 'file') {
      if (!page.seed.reportValidity()) return;
      state.society = makeSociety({ size: /** @type {keyof typeof SIZES} */ (page.size.value), seed: page.seed.valueAsNumber });
    }
    if (!state.society) return;
    view.draw(state.society.lot, state.society.cars);
    refresh(options);
    showCar();
  } catch (error) {
    trouble(error);
  }
}

/** Another lot has other cars, so spots chosen by hand mean nothing there. */
function forgetHand() {
  state.byHand = undefined;
  state.change = '';
  state.chosen = undefined;
  state.moving = false;
  page.habit.querySelector('option[value="hand"]')?.setAttribute('hidden', '');
  if (page.habit.value === 'hand') page.habit.value = 'considerate';
}

/** @param {unknown} error */
function trouble(error) {
  page.headline.textContent = error instanceof Error ? error.message : String(error);
  page.detail.textContent = state.now ? 'The lot you had open is still here.' : '';
}

async function openFile() {
  const file = page.file.files?.[0];
  page.file.value = '';
  if (!file) return;
  try {
    if (file.size > 10_000_000) throw new Error('This file is larger than 10 MB, which is too large to open here.');
    const { society, arrangement } = societyFromText(await file.text());
    forgetHand();
    state.society = society;
    page.size.querySelector('option[value="file"]')?.removeAttribute('hidden');
    page.size.value = 'file';
    if (arrangement) {
      state.byHand = arrangement;
      page.habit.querySelector('option[value="hand"]')?.removeAttribute('hidden');
      page.habit.value = 'hand';
    }
    build();
  } catch (error) {
    trouble(error);
  }
}

function saveFile() {
  const { society, spots } = needNow();
  const url = URL.createObjectURL(new Blob([societyToText(society, spots)], { type: 'application/json' }));
  make('a', { href: url, download: `${society.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lot'}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The address remembers the lot and the moment. Changes by hand are kept in files instead. */
function remember() {
  if (page.size.value === 'file' || page.habit.value === 'hand') return history.replaceState(null, '', location.pathname);
  const parts = { size: page.size.value, seed: page.seed.value, habit: page.habit.value, off: page.off.value, night: String(state.night), at: String(state.at) };
  history.replaceState(null, '', `#${new URLSearchParams(parts)}`);
}

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag @param {Record<string, string>} [attributes] @param {(Node | string)[]} [children]
 */
function make(tag, attributes = {}, children = []) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  element.append(...children);
  return element;
}

/** @param {1 | -1} direction */
function jump(direction) {
  const { moves } = needNow().night;
  for (let i = state.at + direction; i >= 0 && i < moves.length; i += direction) {
    if (moves[i]?.phoned.length) return showMoment(i);
  }
}

function start() {
  const asked = new URLSearchParams(location.hash.slice(1));
  if (Object.hasOwn(SIZES, asked.get('size') ?? '')) page.size.value = asked.get('size') ?? 'pair';
  if (/^\d{1,6}$/.test(asked.get('seed') ?? '')) page.seed.value = asked.get('seed') ?? '1';
  if (Object.hasOwn(HABITS, asked.get('habit') ?? '')) page.habit.value = asked.get('habit') ?? 'considerate';
  if (['0', '20', '40', '60'].includes(asked.get('off') ?? '')) page.off.value = asked.get('off') ?? '0';
  if (/^\d{1,6}$/.test(asked.get('night') ?? '')) state.night = Number(asked.get('night'));
  const at = /^\d{1,6}$/.test(asked.get('at') ?? '') ? Number(asked.get('at')) : undefined;

  get('setup', HTMLFormElement).addEventListener('submit', (event) => event.preventDefault());
  page.size.addEventListener('change', () => (forgetHand(), build()));
  page.seed.addEventListener('change', () => {
    if (!page.seed.reportValidity()) return;
    if (page.size.value === 'file') page.size.value = 'pair';
    forgetHand();
    build();
  });
  for (const select of [page.habit, page.off]) {
    select.addEventListener('change', () => {
      state.change = '';
      refresh();
      showCar();
    });
  }
  page.another.addEventListener('click', () => {
    state.night++;
    state.change = '';
    refresh();
    showCar();
  });
  get('open', HTMLButtonElement).addEventListener('click', () => page.file.click());
  page.file.addEventListener('change', openFile);
  get('save', HTMLButtonElement).addEventListener('click', saveFile);

  page.slider.addEventListener('input', () => showMoment(Number(page.slider.value)));
  page.previous.addEventListener('click', () => jump(-1));
  page.next.addEventListener('click', () => jump(1));

  get('find', HTMLFormElement).addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = page.wanted.value.trim().toUpperCase();
    const car = needNow().cars.find((c) => c.id.toUpperCase() === typed);
    page.wanted.setCustomValidity(car ? '' : `There is no car called ${typed || 'that'}.`);
    if (!car) return void page.wanted.reportValidity();
    state.moving = false;
    chooseCar(car.id);
  });
  page.wanted.addEventListener('input', () => page.wanted.setCustomValidity(''));
  page.move.addEventListener('click', () => {
    state.moving = !state.moving;
    showCar();
    showMoment(state.at);
  });

  build();
  if (at !== undefined && state.now) showMoment(Math.min(at, state.now.night.moves.length));
}

start();
