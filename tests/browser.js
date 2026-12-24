import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { createCheckpoint } from '../src/server/checkpoint.js';
import { nodeListener } from '../src/server/node.js';
import { createView } from '../src/widget/view.js';
import { humanTrace, seeded } from './traces.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const FORM = `<!DOCTYPE html><title>Form</title><script type="module" src="/src/widget/index.js"></script>
<form><human-checkpoint name="checkpoint" endpoint="/checkpoint" required><a href="#mail">Email us</a></human-checkpoint>
<button id="send">Send</button></form>
<script>
window.shots = []; window.passes = []; window.sent = 0;
addEventListener('shot', (event) => shots.push(event.detail));
addEventListener('verified', (event) => passes.push(event.detail.pass));
addEventListener('submit', (event) => { event.preventDefault(); sent += 1; });
</script>`;

/** A site with a form and a real checkpoint. */
export async function openSite() {
  const checkpoint = createCheckpoint({ secret: 's'.repeat(32), explain: true });
  const api = nodeListener(checkpoint.fetch);
  const server = http.createServer((request, response) => {
    if (request.url.startsWith('/checkpoint/')) return api(request, response);
    const isScript = request.url.startsWith('/src/');
    response.setHeader('content-type', isScript ? 'text/javascript' : 'text/html');
    return response.end(isScript ? fs.readFileSync(path.join(ROOT, request.url)) : FORM);
  });
  await once(server.listen(0, 'localhost'), 'listening');
  return { checkpoint, origin: `http://localhost:${server.address().port}`, close: () => server.close() };
}

/** Chromium that doesn't admit to being automated, so that only the motion gives it away. */
export const launch = () => chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });

let covered = 0;

/** Save what a page ran where `c8 report` looks for it. */
async function saveCoverage(page, origin) {
  const entries = await page.coverage.stopJSCoverage();
  if (!process.env.NODE_V8_COVERAGE) return;
  const result = entries
    .filter(({ url }) => url.startsWith(`${origin}/src/`))
    .map(({ scriptId, url, functions }) => {
      const file = pathToFileURL(path.join(ROOT, new URL(url).pathname)).href;
      return { scriptId, url: file, functions };
    });
  covered += 1;
  const name = `coverage-${process.pid}-${Date.now()}-${covered}.json`;
  fs.writeFileSync(path.join(process.env.NODE_V8_COVERAGE, name), JSON.stringify({ result }));
}

/** Open the form, run `play`, and fail on any script error. */
export async function visit(browser, origin, play, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const isChromium = browser.browserType().name() === 'chromium';
  if (isChromium) await page.coverage.startJSCoverage();
  const courts = [];
  page.on('response', async (response) => {
    if (response.url().endsWith('/challenge') && response.ok()) courts.push((await response.json()).court);
  });
  await page.goto(origin);
  const visitor = {
    page,
    courts,
    button: page.getByRole('button', { name: /human|Verified|connect/ }),
    dialog: page.getByRole('dialog'),
    status: page.getByRole('status'),
    async court(number = 1) {
      while (courts.length < number) await page.waitForTimeout(10);
      await page.locator('canvas[data-phase="ready"]').waitFor();
      return courts[number - 1];
    },
    /** Play a trace with the real mouse, in real time. */
    async shoot(court, { approach, pull }) {
      const size = page.viewportSize();
      const view = createView(size.width, size.height, court);
      const started = Date.now() - (approach[0] ?? pull[0])[2];
      const move = async ([x, y, time]) => {
        await page.waitForTimeout(Math.max(0, time - (Date.now() - started)));
        await page.mouse.move(view.left + x * view.scale, view.top + y * view.scale);
      };
      for (const sample of approach) await move(sample);
      await move(pull[0]);
      await page.mouse.down();
      for (const sample of pull.slice(1)) await move(sample);
      await page.mouse.up();
    },
    shots: () => page.evaluate(() => window.shots),
    async waitForShots(count) {
      await page.waitForFunction((wanted) => window.shots.length >= wanted, count);
      return visitor.shots();
    },
  };
  try {
    await play(visitor);
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    if (isChromium) await saveCoverage(page, origin);
    await context.close();
  }
}

/** Open the court and score the way a person does. */
export async function score(visitor, seed = 9) {
  await visitor.button.click();
  const court = await visitor.court();
  await visitor.shoot(court, humanTrace(court, seeded(seed)));
}
