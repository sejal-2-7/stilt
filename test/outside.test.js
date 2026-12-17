import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { makeSociety } from '../src/lot/make.js';
import { parkByHabit } from '../src/night/habits.js';
import { addUp, runNight } from '../src/night/night.js';
import { fileFor, makeServer } from '../src/server/server.js';
import { tellMore, tellMove, tellNight } from '../src/view/tell.js';

const here = (/** @type {string} */ path) => fileURLToPath(new URL(path, import.meta.url));
const CLI = here('../src/cli.js');
const run = promisify(execFile);

/** @param {number} port @param {string} path @param {{host?: string, method?: string}} [options] */
function ask(port, path, { host = `127.0.0.1:${port}`, method = 'GET' } = {}) {
  return new Promise((resolve, reject) => {
    const r = request({ port, host: '127.0.0.1', path, method, headers: { host } }, async (response) => {
      let body = '';
      for await (const part of response) body += part;
      resolve({ status: response.statusCode, headers: response.headers, body });
    });
    r.on('error', reject);
    r.end();
  });
}

test('a night is told in plain sentences', () => {
  const { lot, cars } = makeSociety();
  const night = runNight(lot, cars, parkByHabit(lot, cars));
  const bill = addUp(night);
  assert.equal(tellNight(bill), '41 phone calls to get everybody in and out.');
  assert.match(tellMore(bill, cars.length), /^32 times, somebody could not just drive\. They waited 201 minutes between them\. All of it was in the morning\. 5 calls came before 7:00 or after 22:30\.$/);
  for (const move of night.moves) assert.match(tellMove(move), /^[A-B]-\d+ (comes home|goes out)\.( .+ (is|are) in the way\. Waited \d+ minutes\.)?$/);
  const told = night.moves.map(tellMove).join('\n');
  assert.match(told, /^B-1202 goes out\. B-1003 is in the way\. Waited 6 minutes\.$/m);
  assert.match(told, /^A-1704 goes out\. A-1404 and A-703 are in the way\. Waited 7 minutes\.$/m);
  const careless = addUp(runNight(lot, cars, parkByHabit(lot, cars, 'careless')));
  assert.equal(tellNight(careless), 'Nobody was phoned, but 65 cars stood on the road.');
  assert.match(tellMore(careless, cars.length), /^65 of 113 cars found no spot/);
  assert.equal(tellNight({ ...careless, onTheRoad: 0 }), 'Nobody was phoned. Everybody just drove in and out.');
});

test('the server gives out the page and nothing else', async (t) => {
  const server = makeServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const home = await ask(port, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /<title>Stilt<\/title>/);
  assert.match(home.headers['content-security-policy'], /default-src 'none'/);
  assert.equal((await ask(port, '/src/night/night.js')).status, 200);
  assert.equal((await ask(port, '/', { method: 'HEAD' })).body, '');
  assert.equal((await ask(port, '/', { method: 'POST' })).status, 405);
  assert.equal((await ask(port, '/', { host: 'evil.example' })).status, 421);
  for (const path of ['/package.json', '/web/../package.json', '/web/%2e%2e/package.json', '/src/..%2fpackage.json', '/.git/config', '/web', '/web/missing.js', '/%', '/web/%00.js']) {
    assert.equal((await ask(port, path)).status, 404, path);
  }
  for (const path of ['/../etc/passwd.js', '/web/../../x.js', '/webby/x.js', '/web\\..\\x.js', '/test/night.test.js']) assert.equal(fileFor(path), undefined);
});

test('the command line runs nights, follows a car and reads its own files', async () => {
  const { stdout } = await run('node', [CLI, 'night']);
  assert.match(stdout, /41 phone calls/);
  assert.equal(stdout.split('\n').filter((l) => /goes out\. /.test(l)).length, 32);
  const file = join(await mkdtemp(join(tmpdir(), 'stilt-')), 'my.json');
  await run('node', [CLI, 'save', '--out', file]);
  assert.match(await readFile(file, 'utf8'), /"format": "stilt-lot"/);
  assert.equal((await run('node', [CLI, 'night', '--file', file])).stdout, stdout);
  assert.match((await run('node', [CLI, 'car', 'B-1102'])).stdout, /B-1102, spot 41\. Comes home at 19:11, goes out at 10:40\.[^]*7:18 {2}Phoned, because B-1002 goes out\./);
  assert.match((await run('node', [CLI, 'nights', '--size', 'building', '--off', '40'])).stdout, /Calls a night +\d+\.\d/);
  assert.match((await run('node', [CLI, 'lot', '--size', 'building'])).stdout, /^\|{4}#\|{4} \n/);
});

test('the planned example needs no calls when everybody is on time', async () => {
  const { stdout } = await run('node', [CLI, 'night', '--file', here('../samples/planned.json')]);
  assert.match(stdout, /Nobody was phoned\. Everybody just drove in and out\./);
});

test('mistakes on the command line are explained', async () => {
  /** @type {[string[], RegExp][]} */
  const mistakes = [
    [['nihgt'], /no command called "nihgt"/],
    [['night', '--size', 'huge'], /no size called "huge"/],
    [['night', '--habit', 'rude'], /no habit called "rude"/],
    [['night', '--seed', '-1'], /--seed/],
    [['night', '--off', '500'], /between 0 and 240/],
    [['night', '--cars', '999'], /from 1 to 120/],
    [['car'], /Which car/],
    [['car', 'Z-1'], /no car called Z-1/],
  ];
  for (const [args, message] of mistakes) {
    await assert.rejects(run('node', [CLI, ...args]), (/** @type {any} */ e) => e.code === 1 && message.test(e.stderr));
  }
});
