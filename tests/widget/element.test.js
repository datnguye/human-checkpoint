import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { AGENTS } from '../../docs/site/demo/agents.js';
import { createView } from '../../src/widget/view.js';
import { launch, openSite, score, visit } from '../browser.js';
import { humanTrace, seeded } from '../traces.js';

let browser;
let site;

before(async () => {
  [browser, site] = await Promise.all([launch(), openSite()]);
});
after(async () => {
  await browser.close();
  site.close();
});

const play = (name, steps, options) =>
  test(name, { timeout: 60_000 }, () => visit(browser, site.origin, steps, options));
const POLICY = "default-src 'none'; script-src 'self'; connect-src 'self'; require-trusted-types-for 'script'";
const fieldOf = (page) => page.evaluate(() => new FormData(document.querySelector('form')).get('checkpoint'));
const weak = ({ ball }) => ({
  approach: [],
  pull: [
    [ball.x, ball.y, 0],
    [ball.x, ball.y + 40, 20],
  ],
});
const answerWith = (page, route, change) =>
  page.route(`**/checkpoint/${route}`, async (call) => {
    const response = await call.fetch();
    await call.fulfill({ response, json: { ...(await response.json()), ...change } });
  });

play('a human scores, the form gets a pass, and the server accepts it once', async (visitor) => {
  const { page, button, dialog } = visitor;
  await page.click('#send');
  assert.equal(await page.evaluate(() => window.sent), 0);
  await score(visitor);
  const [shot] = await visitor.waitForShots(1);
  assert.equal(shot.outcome, 'basket', `${shot.outcome}: ${shot.signals}`);
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await button.innerText(), 'Verified');
  await button.click();
  assert.equal(await dialog.isVisible(), false);
  await page.click('#send');
  assert.equal(await page.evaluate(() => window.sent), 1);
  const pass = await fieldOf(page);
  assert.deepEqual(await page.evaluate(() => window.passes), [pass]);
  assert.equal(await site.checkpoint.verify(pass), true);
  assert.equal(await site.checkpoint.verify(pass), false);
  await page.evaluate(() => document.querySelector('form').reset());
  assert.equal(await button.innerText(), "I'm human");
  assert.equal(await fieldOf(page), null);
});

for (const [name, agent] of Object.entries(AGENTS)) {
  play(`the ${name} agent gets a new challenge instead of a pass`, async (visitor) => {
    await visitor.button.click();
    const court = await visitor.court();
    await visitor.shoot(court, agent(court));
    const [shot] = await visitor.waitForShots(1);
    assert.equal(shot.outcome, 'agent');
    await visitor.court(2);
    assert.match(await visitor.status.innerText(), /automated/);
    assert.equal(await fieldOf(visitor.page), null);
  });
}

play('a browser that admits to automation is an agent, however it moves', async (visitor) => {
  await visitor.page.evaluate(() => Object.defineProperty(navigator, 'webdriver', { value: true }));
  await score(visitor);
  assert.ok((await visitor.waitForShots(1))[0].signals.includes('webdriver'));
});

play('events made by a script are untrusted', async (visitor) => {
  await visitor.button.click();
  const court = await visitor.court();
  await visitor.page.evaluate(() => {
    const canvas = document.querySelector('human-checkpoint').shadowRoot.querySelector('canvas');
    canvas.dispatchEvent(new PointerEvent('pointermove', { isPrimary: true, pointerType: 'mouse' }));
  });
  await visitor.shoot(court, humanTrace(court, seeded(9)));
  assert.ok((await visitor.waitForShots(1))[0].signals.includes('untrusted'));
});

play('a tiny pull is free, five misses bring a new challenge', async (visitor) => {
  const { page, status } = visitor;
  await visitor.button.click();
  const court = await visitor.court();
  const { x, y } = court.ball;
  await visitor.shoot(court, {
    approach: [[10, 10, 0]],
    pull: [
      [x, y, 10],
      [x, y + 10, 20],
    ],
  });
  await visitor.shoot(court, {
    approach: [],
    pull: [
      [x + 90, y, 0],
      [x, y + 90, 20],
    ],
  });
  assert.deepEqual(await visitor.shots(), []);
  for (const left of [4, 3, 2, 1, 0]) {
    await visitor.shoot(court, weak(court));
    const shots = await visitor.waitForShots(5 - left);
    assert.deepEqual(shots.at(-1), { outcome: 'miss', shots: left });
    if (left > 1) await status.getByText(`${left} shots left`).waitFor();
    if (left === 1) await status.getByText('1 shot left').waitFor();
    await visitor.court(left ? 1 : 2);
  }
  assert.notDeepEqual(visitor.courts[1], court);
  await page.keyboard.press('Escape');
});

play('an expired challenge is replaced', async (visitor) => {
  await answerWith(visitor.page, 'shot', { outcome: 'expired', shots: 0 });
  await visitor.button.click();
  await visitor.shoot(await visitor.court(), weak(visitor.courts[0]));
  await visitor.court(2);
  assert.match(await visitor.status.innerText(), /time/);
});

play('an expired pass leaves the form', async (visitor) => {
  await answerWith(visitor.page, 'shot', { outcome: 'basket', pass: 'short.lived', expires: 4000 });
  await visitor.button.click();
  const answered = visitor.page.waitForResponse('**/checkpoint/shot').then(() => Date.now());
  await visitor.shoot(await visitor.court(), weak(visitor.courts[0]));
  await visitor.page.getByText('Verified', { exact: true }).waitFor();
  assert.equal(await fieldOf(visitor.page), 'short.lived');
  await visitor.page.getByText("I'm human").waitFor();
  assert.ok(Date.now() - (await answered) < 4700, 'the pass outlived its answer');
  assert.equal(await fieldOf(visitor.page), null);
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await visitor.page.route('**/checkpoint/challenge', async (call) => {
    await held;
    await call.continue();
  });
  await visitor.button.click();
  await visitor.dialog.waitFor();
  assert.equal(await visitor.status.innerText(), 'Setting up the court…');
  assert.equal(await visitor.page.locator('canvas').evaluate((canvas) => canvas.width), 0);
  release();
  await visitor.court(2);
});

play('only the main mouse button pulls the ball', async ({ page, button, court }) => {
  await button.click();
  const given = await court();
  const { scale, left, top } = createView(1280, 800, given);
  await page.mouse.move(left + given.ball.x * scale, top + given.ball.y * scale);
  await page.mouse.down({ button: 'right' });
  assert.equal(await page.locator('canvas').getAttribute('data-phase'), 'ready');
});

play('a transport set before the widget loads is kept', async ({ page }) => {
  const kept = await page.evaluate(async () => {
    const early = document.createElement('early-checkpoint');
    const mine = () => {};
    early.transport = mine;
    document.body.append(early);
    const { HumanCheckpoint } = await import('/src/widget/element.js');
    customElements.define('early-checkpoint', class extends HumanCheckpoint {});
    return early.transport === mine;
  });
  assert.equal(kept, true);
});

play('a strict content security policy changes nothing', async ({ page, button, dialog, court }) => {
  await page.route(site.origin, async (call) => {
    const response = await call.fetch();
    const headers = { ...response.headers(), 'content-security-policy': POLICY };
    await call.fulfill({ response, headers });
  });
  await page.reload();
  assert.equal(await button.evaluate((element) => getComputedStyle(element).display), 'flex');
  await button.click();
  await court();
  assert.equal((await dialog.boundingBox()).width, 1280);
});

play('Escape and the close button leave the court and give the focus back', async (visitor) => {
  const { page, button, dialog } = visitor;
  const focused = () => page.evaluate(() => document.activeElement.shadowRoot?.activeElement?.className);
  await button.click();
  await visitor.court();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await focused(), /open/);
  await page.keyboard.press('Enter');
  await visitor.court(2);
  await page.getByRole('button', { name: 'Close' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await focused(), /open/);
});

play('leaving before an answer arrives changes nothing', async (visitor) => {
  const { page, button, dialog } = visitor;
  const waiting = [];
  await page.route('**/checkpoint/challenge', (call) => (waiting.length ? call.continue() : waiting.push(call)));
  await button.click();
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await button.click();
  const court = await visitor.court();
  const late = page.waitForResponse('**/checkpoint/challenge');
  await waiting[0].continue();
  await late;
  assert.equal(await dialog.isVisible(), true);
  await page.route('**/checkpoint/shot', (call) => call.abort());
  await visitor.shoot(court, weak(court));
  await page.evaluate(() => document.querySelector('human-checkpoint').remove());
  await page.waitForTimeout(300);
  assert.deepEqual(await visitor.shots(), []);
});

play('leaving while the confetti falls keeps the pass', async (visitor) => {
  await score(visitor);
  await visitor.status.getByText('Basket').waitFor();
  await visitor.page.keyboard.press('Escape');
  await visitor.page.getByText('Verified', { exact: true }).waitFor();
  assert.ok(await fieldOf(visitor.page));
});

play('an unreachable checkpoint says so, and can be tried again', async (visitor) => {
  const { page, button, dialog } = visitor;
  await page.route('**/checkpoint/challenge', (call) => call.fulfill({ status: 500, body: '' }));
  await button.click();
  await page.getByText("Couldn't connect. Try again").waitFor();
  assert.equal(await dialog.isVisible(), false);
  await page.unroute('**/checkpoint/challenge');
  await button.click();
  await page.route('**/checkpoint/shot', (call) => call.abort());
  await visitor.shoot(await visitor.court(), weak(visitor.courts[0]));
  await page.getByText("Couldn't connect. Try again").waitFor();
});

play('the other way in is always visible', async ({ page, button }) => {
  assert.equal(await page.getByRole('link', { name: 'Email us' }).isVisible(), true);
  await page.evaluate(() => document.querySelector('human-checkpoint').removeAttribute('required'));
  await page.click('#send');
  assert.equal(await page.evaluate(() => window.sent), 1);
  assert.equal(await button.innerText(), "I'm human");
});

play('a page can bring its own transport', async (visitor) => {
  await visitor.page.evaluate(() => {
    window.asked = [];
    document.querySelector('human-checkpoint').removeAttribute('endpoint');
    document.querySelector('human-checkpoint').transport = async (request) => {
      window.asked.push(new URL(request.url).pathname);
      return fetch('/checkpoint/challenge', { method: 'POST', body: await request.text() });
    };
  });
  await visitor.button.click();
  await visitor.court();
  assert.deepEqual(await visitor.page.evaluate(() => window.asked), ['/challenge']);
});

play('the court survives a resize and a very long pull', async (visitor) => {
  const { page } = visitor;
  await visitor.button.click();
  const court = await visitor.court();
  await page.setViewportSize({ width: 900, height: 700 });
  await page.evaluate(() => {
    const canvas = document.querySelector('human-checkpoint').shadowRoot.querySelector('canvas');
    canvas.addEventListener('pointerdown', () => {
      for (let i = 0; i < 4100; i += 1) {
        canvas.dispatchEvent(new PointerEvent('pointermove', { isPrimary: true, clientX: i % 7, clientY: 600 }));
      }
    });
  });
  await visitor.shoot(court, humanTrace(court, seeded(9)));
  const [shot] = await visitor.waitForShots(1);
  assert.ok(['agent', 'miss'].includes(shot.outcome));
});

play(
  'reduced motion still plays',
  async (visitor) => {
    await score(visitor);
    assert.equal((await visitor.waitForShots(1))[0].outcome, 'basket');
    await visitor.dialog.waitFor({ state: 'hidden' });
  },
  { reducedMotion: 'reduce' },
);

play(
  'a finger can pull, and a cancelled touch puts the ball back',
  async (visitor) => {
    const { page } = visitor;
    await visitor.button.tap();
    const court = await visitor.court();
    const canvas = page.locator('canvas');
    const finger = await page.context().newCDPSession(page);
    const scale = Math.min(390 / court.width, 800 / 1000);
    const at = (x, y) => [{ x: (390 - court.width * scale) / 2 + x * scale, y: (800 - 1000 * scale) / 2 + y * scale }];
    const touch = (type, touchPoints) => finger.send('Input.dispatchTouchEvent', { type, touchPoints });
    const { x, y } = court.ball;
    await touch('touchStart', at(x, y));
    await touch('touchMove', at(x, y + 60));
    assert.equal(await canvas.getAttribute('data-phase'), 'pulling');
    await touch('touchCancel', []);
    await visitor.court();
    await touch('touchStart', at(x, y));
    await touch('touchMove', at(x, y + 60));
    await touch('touchEnd', []);
    assert.equal((await visitor.waitForShots(1))[0].outcome, 'miss');
  },
  { viewport: { width: 390, height: 800 }, hasTouch: true },
);

play('the button fits a narrow form', async ({ page, button }) => {
  assert.equal((await button.boundingBox()).width, 260);
  await page.addStyleTag({ content: 'form { width: 200px }' });
  assert.equal((await button.boundingBox()).width, 200);
});

play('moving to another document and back keeps the styles', async ({ page, button }) => {
  const displays = await page.evaluate(() => {
    const widget = document.querySelector('human-checkpoint');
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const display = () => getComputedStyle(widget.shadowRoot.querySelector('.open')).display;
    frame.contentDocument.body.append(widget);
    const away = display();
    document.createElement('template').content.append(widget);
    document.querySelector('form').append(widget);
    return [away, display()];
  });
  assert.deepEqual(displays, ['flex', 'flex']);
  assert.equal(await button.innerText(), "I'm human");
});

play('leaving while the ball flies keeps a basket that was already answered', async (visitor) => {
  const { page, dialog } = visitor;
  await answerWith(page, 'shot', { outcome: 'basket', pass: 'early.bird', expires: 60_000 });
  await visitor.button.click();
  const court = await visitor.court();
  const answered = page.waitForResponse('**/checkpoint/shot').then((response) => response.finished());
  await visitor.shoot(court, humanTrace(court, seeded(9)));
  await answered;
  await page.waitForTimeout(100);
  assert.deepEqual(await visitor.shots(), []);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await page.getByText('Verified', { exact: true }).waitFor();
  assert.equal((await visitor.shots()).length, 1);
  assert.equal(await fieldOf(page), 'early.bird');
});

play('turning the window brings a court of the new shape, once the ball is at rest', async (visitor) => {
  const { page, status } = visitor;
  await visitor.button.click();
  const court = await visitor.court();
  await page.route('**/checkpoint/challenge', async (call) => {
    await page.waitForTimeout(400);
    await call.continue();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await status.getByText('Setting up the court…').waitFor();
  await page.waitForTimeout(100);
  const isBlank = await page.locator('canvas').evaluate((canvas) => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    return data.every((value) => value === 0);
  });
  assert.equal(isBlank, true);
  const tall = await visitor.court(2);
  assert.ok(tall.width < court.width);
  assert.match(await status.innerText(), /turned/);
  const { scale, left, top } = createView(390, 844, tall);
  await page.mouse.move(left + tall.ball.x * scale, top + tall.ball.y * scale);
  await page.mouse.down();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(200);
  assert.equal(visitor.courts.length, 2);
  await page.mouse.up();
  assert.ok((await visitor.court(3)).width > tall.width);
});

play(
  'forced colours leave the court alone',
  async (visitor) => {
    await visitor.button.click();
    await visitor.court();
    const backdrop = await visitor.dialog.evaluate((dialog) => getComputedStyle(dialog, '::backdrop').backgroundColor);
    assert.match(backdrop, /^rgba\(10, 15, 28/);
  },
  { forcedColors: 'active' },
);
