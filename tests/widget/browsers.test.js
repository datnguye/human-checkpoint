import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, firefox, webkit } from 'playwright';
import { AGENTS } from '../../docs/site/demo/agents.js';
import { openSite, score, visit } from '../browser.js';

let page;
let server;

before(async () => {
  [page, server] = await Promise.all([openSite(), openSite()]);
});
after(() => {
  page.close();
  server.close();
});

const prepare = (visitor) =>
  visitor.page.evaluate((endpoint) => {
    Object.defineProperty(navigator, 'webdriver', { value: false });
    document.querySelector('human-checkpoint').setAttribute('endpoint', endpoint);
  }, `${server.origin}/checkpoint`);

for (const type of [chromium, firefox, webkit]) {
  test(`${type.name()}: with the checkpoint on another origin, a human passes and an agent doesn't`, {
    timeout: 90_000,
  }, async () => {
    const browser = await type.launch();
    try {
      await visit(browser, page.origin, async (visitor) => {
        await prepare(visitor);
        await visitor.button.click();
        const court = await visitor.court();
        await visitor.shoot(court, AGENTS.leap(court));
        assert.equal((await visitor.waitForShots(1))[0].outcome, 'agent');
        await visitor.court(2);
        await visitor.page.keyboard.press('Escape');
        await visitor.dialog.waitFor({ state: 'hidden' });
      });
      await visit(browser, page.origin, async (visitor) => {
        await prepare(visitor);
        await score(visitor);
        const [shot] = await visitor.waitForShots(1);
        assert.equal(shot.outcome, 'basket', `${shot.outcome}: ${shot.signals}`);
        await visitor.dialog.waitFor({ state: 'hidden' });
        await visitor.page.click('#send');
        assert.equal(await visitor.page.evaluate(() => window.sent), 1);
        assert.equal(await server.checkpoint.verify(shot.pass), true);
      });
    } finally {
      await browser.close();
    }
  });
}
