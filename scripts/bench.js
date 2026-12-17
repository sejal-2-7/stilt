/** How long one night takes to park and to run. A planner would have to try many thousands. */

import { cpus } from 'node:os';
import { makeSociety, SIZES } from '../src/lot/make.js';
import { parkByHabit } from '../src/night/habits.js';
import { addUp, runNight } from '../src/night/night.js';

console.log(`Node ${process.version}, ${cpus().length} cores\n`);
console.log('   cars    park     run   nights a second   calls');
for (const size of /** @type {(keyof typeof SIZES)[]} */ (['building', 'pair', 'deep', 'complex'])) {
  const { lot, cars } = makeSociety({ size });
  const rounds = size === 'complex' ? 30 : 300;
  /** @param {() => unknown} work */
  const time = (work) => {
    for (let i = 0; i < rounds / 5; i++) work(); // warm up
    const start = performance.now();
    for (let i = 0; i < rounds; i++) work();
    return (performance.now() - start) / rounds;
  };
  const arrangement = parkByHabit(lot, cars);
  const park = time(() => parkByHabit(lot, cars));
  const run = time(() => runNight(lot, cars, arrangement));
  const calls = addUp(runNight(lot, cars, arrangement)).calls;
  console.log(`${String(cars.length).padStart(7)} ${`${park.toFixed(1)} ms`.padStart(7)} ${`${run.toFixed(1)} ms`.padStart(7)} ${String(Math.round(1000 / run)).padStart(17)} ${String(calls).padStart(7)}`);
}
