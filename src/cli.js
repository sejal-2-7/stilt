#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { clock } from './core/clock.js';
import { societyFromText, societyToText } from './lot/file.js';
import { makeSociety, SIZES } from './lot/make.js';
import { HABITS, parkByHabit } from './night/habits.js';
import { addUp, runNight } from './night/night.js';
import { anotherNight } from './night/unpunctual.js';
import { makeServer } from './server/server.js';
import { count, tellCar, tellMore, tellMove, tellNight } from './view/tell.js';

/** @typedef {import('./night/habits.js').Habit} Habit */

const HELP = `Stilt: who blocks whom under the building

  stilt serve                    open the lot on http://127.0.0.1:4380
  stilt night                    run one night and list every phone call
  stilt nights                   run 100 nights and take the average
  stilt car A-402                what one car goes through
  stilt lot                      print the drawing of the lot
  stilt save --out my.json       write the lot, the cars and their spots to a file

Choosing a lot:
  --size pair                    building (40 spots), pair (120), deep (216, rows
                                 of up to five) or complex (640)
  --seed 1                       another number gives other people
  --cars 100                     change the number of cars
  --file my.json                 use a lot from a file instead

Choosing a night:
  --habit considerate|careless   how people park (default: considerate)
  --off 40                       minutes people are usually off (default: 0)
  --mornings 40                  the same for the morning (default: a third of that)
  --night 1                      another number is another night
`;

const { values, positionals } = readArguments();
const [command = 'help', argument] = positionals;

try {
  if (values.help || command === 'help') console.log(HELP);
  else if (command === 'serve') serve();
  else if (command === 'night') await night();
  else if (command === 'nights') await nights();
  else if (command === 'car') await car();
  else if (command === 'lot') console.log((await load()).society.lot.rows.join('\n'));
  else if (command === 'save') await save();
  else fail(`There is no command called "${command}". Try: stilt help`);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        size: { type: 'string', default: 'pair' },
        seed: { type: 'string', default: '1' },
        cars: { type: 'string' },
        file: { type: 'string' },
        habit: { type: 'string' },
        off: { type: 'string', default: '0' },
        mornings: { type: 'string' },
        night: { type: 'string', default: '1' },
        out: { type: 'string' },
        port: { type: 'string', default: '4380' },
        help: { type: 'boolean', short: 'h', default: false },
      },
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

async function load() {
  if (values.file) return societyFromText(await readFile(values.file, 'utf8'));
  if (!Object.hasOwn(SIZES, values.size)) throw new Error(`There is no size called "${values.size}". Use building, pair, deep or complex.`);
  const options = { size: /** @type {keyof typeof SIZES} */ (values.size), seed: whole(values.seed, '--seed') };
  return { society: makeSociety(values.cars === undefined ? options : { ...options, cars: whole(values.cars, '--cars') }), arrangement: undefined };
}

/** Spots from the file stay as they are, whatever the night. Habits depend on who comes first. */
async function prepare() {
  const { society, arrangement } = await load();
  const habit = values.habit ?? 'considerate';
  if (!Object.hasOwn(HABITS, habit)) throw new Error(`There is no habit called "${habit}". Use considerate or careless.`);
  const off = whole(values.off, '--off');
  const mornings = values.mornings === undefined ? undefined : whole(values.mornings, '--mornings');
  /** @param {number} number */
  const run = (number) => {
    const cars = anotherNight(society.cars, off, number, mornings);
    const spots = values.habit === undefined && arrangement ? arrangement : parkByHabit(society.lot, cars, /** @type {Habit} */ (habit));
    return { cars, spots, night: runNight(society.lot, cars, spots) };
  };
  return { society, run };
}

async function night() {
  const { society, run } = await prepare();
  const result = run(whole(values.night, '--night'));
  const bill = addUp(result.night);
  console.log(`${society.name}, ${count(society.cars.length, 'car')} on ${count(society.lot.spots.length, 'spot')}\n`);
  console.log(`${tellNight(bill)}\n${tellMore(bill, society.cars.length)}\n`);
  for (const move of result.night.moves) if (move.phoned.length > 0) console.log(`${clock(move.time).padStart(5)}  ${tellMove(move)}`);
}

async function nights() {
  const { society, run } = await prepare();
  const total = 100;
  const bills = Array.from({ length: total }, (_, i) => addUp(run(i + 1).night));
  const average = (/** @type {(b: typeof bills[number]) => number} */ of) => (bills.reduce((sum, b) => sum + of(b), 0) / total).toFixed(1);
  const calls = bills.map((b) => b.calls).sort((a, b) => a - b);
  console.log(`${society.name}, ${total} nights, ${count(society.cars.length, 'car')}, people usually ${values.off} minutes off\n`);
  console.log(`Calls a night     ${average((b) => b.calls)}   (from ${calls[0]} to ${calls.at(-1)})`);
  console.log(`  in the evening  ${average((b) => b.evening)}`);
  console.log(`  in the morning  ${average((b) => b.morning)}`);
  console.log(`Minutes waited    ${average((b) => b.waited)}`);
  console.log(`Cars on the road  ${average((b) => b.onTheRoad)}`);
}

async function car() {
  if (!argument) throw new Error('Which car? For example: stilt car A-402');
  const { society, run } = await prepare();
  const { cars, spots, night: result } = run(whole(values.night, '--night'));
  const found = cars.find((c) => c.id === argument);
  if (!found) throw new Error(`There is no car called ${argument}.`);
  const spot = society.lot.spotNumber.get(spots.get(argument) ?? -1);
  console.log(`${argument}, ${spot ? `spot ${spot}` : 'on the road'}. ${tellCar(found)}\n`);
  for (const move of result.moves) {
    if (move.car === argument) console.log(`${clock(move.time).padStart(5)}  ${tellMove(move)}`);
    else if (move.phoned.includes(argument)) console.log(`${clock(move.time).padStart(5)}  Phoned, because ${move.car} ${move.what === 'in' ? 'comes home' : 'goes out'}.`);
  }
}

async function save() {
  const { society, run } = await prepare();
  const text = societyToText(society, run(whole(values.night, '--night')).spots);
  if (!values.out) return void process.stdout.write(text);
  await writeFile(values.out, text);
  console.log(`Wrote ${values.out}`);
}

function serve() {
  const port = whole(values.port, '--port');
  const server = makeServer();
  server.on('error', (error) => fail('code' in error && error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try --port ${port + 1}` : error.message));
  server.listen(port, '127.0.0.1', () => console.log(`Stilt is on http://127.0.0.1:${port}`));
}

/** @param {string} text @param {string} flag */
function whole(text, flag) {
  if (!/^\d{1,9}$/.test(text)) throw new Error(`${flag} must be a whole number.`);
  return Number(text);
}

/** @param {string} message @returns {never} */
function fail(message) {
  console.error(message);
  process.exit(1);
}
