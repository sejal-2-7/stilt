/**
 * Uses the page in a real browser, the way a person would.
 *
 * Playwright is not a dependency. Either run `npm install --no-save playwright`
 * or point PLAYWRIGHT at a copy. CHROME can point at the browser to use.
 * With --shots the screens are saved in shots/.
 */

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { makeServer } from '../src/server/server.js';

const where = process.env.PLAYWRIGHT;
/** @type {any} */
const playwright = await import(where ? pathToFileURL(`${where}/index.mjs`).href : /** @type {any} */ ('playwright')).catch(() => {
  console.error('Playwright was not found. Run: npm install --no-save playwright');
  process.exit(1);
});

const server = makeServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
const base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}/`;
const browser = await playwright.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
const page = await context.newPage();
/** @type {string[]} */
const problems = [];
page.on('console', (/** @type {any} */ m) => m.type() !== 'log' && problems.push(m.text()));
page.on('pageerror', (/** @type {any} */ e) => problems.push(e.message));

const text = (/** @type {string} */ id) => page.locator(`#${id}`).innerText();
const calls = async () => Number(/^([\d,]+) phone call/.exec(await text('headline'))?.[1]?.replace(',', '') ?? 0);
const visible = '#lot .car:not([style*="none"])';
const shots = process.argv.includes('--shots');
if (shots) await mkdir('shots', { recursive: true });
const shot = (/** @type {string} */ file) => (shots ? page.screenshot({ path: `shots/${file}.png` }) : undefined);

let done = 0;
/** @param {string} what @param {() => Promise<unknown>} act */
async function step(what, act) {
  await act();
  done++;
  console.log(`ok ${done} ${what}`);
}

try {
  await step('opens on the first call of the morning', async () => {
    await page.goto(base);
    assert.equal(await text('headline'), '41 phone calls to get everybody in and out.');
    assert.equal(await page.locator('#register li').count(), 32);
    assert.equal(await text('clock'), '5:46');
    assert.equal(await page.locator(`${visible}.moving`).count(), 1);
    assert.equal(await page.locator(`${visible}.in-the-way`).count(), 2);
  });

  await step('goes from call to call', async () => {
    for (let i = 0; i < 5; i++) await page.click('#next');
    assert.equal(await text('clock'), '7:18');
    const told = await text('happening');
    assert.equal(await page.locator('#register [aria-current]').innerText().then((/** @type {string} */ t) => t.replace(/\s+/g, ' ')), `7:18 ${told}`);
    await page.click('#previous');
    assert.equal(await text('clock'), '7:15');
    await page.click('#next');
    await page.locator(`${visible}.in-the-way`).first().click();
    await shot('morning');
  });

  await step('shows the whole night with the slider', async () => {
    await page.locator('#slider').fill('0');
    assert.equal(await page.locator(visible).count(), 1);
    await page.locator('#slider').fill('113');
    assert.equal(await page.locator(visible).count(), 113);
    await page.locator('#slider').press('End');
    assert.equal(await text('clock'), 'Noon');
    assert.ok(await page.locator('#next').isDisabled());
  });

  await step('finds a car, or says that it does not exist', async () => {
    await page.fill('#wanted', 'b-1102');
    await page.click('#find button');
    assert.equal(await text('car-name'), 'B-1102, spot 41');
    assert.match(await text('car-text'), /Comes home at 19:11, goes out at 10:40\.\s+The owner is phoned once\./);
    await page.fill('#wanted', 'Q-9');
    await page.click('#find button');
    assert.match(await page.locator('#wanted').evaluate((/** @type {HTMLInputElement} */ b) => b.validationMessage), /no car called Q-9/);
  });

  await step('swapping two cars changes the calls, and swapping back undoes it', async () => {
    const before = await calls();
    await page.locator('#slider').fill('113');
    await page.fill('#wanted', 'A-1704');
    await page.click('#find button');
    const from = await text('car-name');
    await page.click('#move');
    await page.click('#lot [data-car="B-902"]');
    assert.match(await text('detail'), /^A-1704 swapped with B-902\. /);
    const after = await calls();
    assert.equal(after, before - 4);
    assert.match(await text('detail'), / 4 calls fewer than before\./);
    assert.notEqual(await text('car-name'), from);
    assert.equal(await page.locator('#habit').inputValue(), 'hand');
    await page.click('#move');
    await page.click('#lot [data-car="B-902"]');
    assert.equal(await calls(), before);
    assert.equal(await text('car-name'), from);
  });

  await step('moves a car to a free spot with the keyboard alone', async () => {
    await page.locator('#slider').fill('113');
    await page.locator('#lot [data-car="A-602"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#move').focus();
    await page.keyboard.press('Enter');
    const free = page.locator('#lot .choosable', { hasText: /^24$/ });
    await free.focus();
    await page.keyboard.press('Enter');
    assert.equal(await text('car-name'), 'A-602, spot 24');
    assert.match(await text('detail'), /^A-602 moved to spot 24\./);
  });

  await step('saves what was changed by hand, and opens it again', async () => {
    const before = await calls();
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    const file = await download.path();
    const saved = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(saved.cars.find((/** @type {any} */ c) => c.id === 'A-602').spot, 24);
    await page.selectOption('#size', 'building');
    assert.notEqual(await calls(), before);
    await page.setInputFiles('#file', file);
    await page.waitForFunction(() => /** @type {HTMLSelectElement} */ (document.querySelector('#size')).value === 'file');
    assert.equal(await calls(), before);
  });

  await step('explains a file that cannot be read, and keeps the lot', async () => {
    await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"other"}') });
    await page.waitForFunction(() => document.querySelector('#headline')?.textContent === 'This is not a Stilt file.');
    assert.match(await text('detail'), /still here/);
    assert.ok((await page.locator('#lot .car').count()) === 113);
  });

  await step('the planned example is perfect until people are late', async () => {
    await page.setInputFiles('#file', 'samples/planned.json');
    await page.waitForFunction(() => document.querySelector('#headline')?.textContent === 'Nobody was phoned. Everybody just drove in and out.');
    await page.selectOption('#off', '40');
    assert.ok((await calls()) > 5);
    const first = await text('headline');
    const seen = new Set([first]);
    for (let i = 0; i < 4; i++) {
      await page.click('#another');
      seen.add(await text('headline'));
    }
    assert.ok(seen.size > 1);
    await shot('unpunctual');
  });

  await step('careless parking leaves cars on the road', async () => {
    await page.selectOption('#size', 'pair');
    await page.selectOption('#off', '0');
    await page.selectOption('#habit', 'careless');
    assert.equal(await text('headline'), 'Nobody was phoned, but 65 cars stood on the road.');
    await shot('careless');
  });

  await step('runs eight buildings with 602 cars', async () => {
    await page.selectOption('#habit', 'considerate');
    await page.selectOption('#size', 'complex');
    assert.equal(await calls(), 228);
    await shot('complex');
  });

  await step('a link opens the same moment', async () => {
    await page.click('#next');
    const before = [await text('headline'), await text('clock'), await text('happening')];
    const link = page.url();
    await page.goto('about:blank');
    await page.goto(link);
    assert.deepEqual([await text('headline'), await text('clock'), await text('happening')], before);
  });

  await step('fits a narrow screen', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });

  assert.deepEqual(problems, []);
  console.log(`\nAll ${done} steps passed, with nothing unexpected in the console.`);
} finally {
  await browser.close();
  server.close();
}
