import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGENTS } from '../../docs/site/demo/agents.js';
import { createCheckpoint } from '../../src/server/checkpoint.js';
import { humanTrace, seeded } from '../traces.js';

const SECRET = 's'.repeat(32);
const MINUTE = 60_000;

function setUp(options = {}) {
  const clock = { time: 1_000_000 };
  const checkpoint = createCheckpoint({ secret: SECRET, now: () => clock.time, random: seeded(2), ...options });
  const send = (route, body, init = {}) =>
    checkpoint.fetch(
      new Request(`https://site.test/any/path/${route}`, {
        method: 'POST',
        body: typeof body === 'string' ? body : JSON.stringify(body),
        ...init,
      }),
    );
  const post = async (route, body) => (await send(route, body)).json();
  const start = async () => {
    const given = await post('challenge', { aspect: 1.5 });
    clock.time += 10_000;
    return given;
  };
  const score = async () => {
    const { challenge, court } = await start();
    return post('shot', { challenge, trace: humanTrace(court, seeded(4)) });
  };
  return { checkpoint, clock, send, post, start, score };
}

const missing = (court) => {
  const trace = humanTrace(court, seeded(4));
  return { ...trace, pull: trace.pull.slice(0, 3) };
};

test('a human scores and gets a pass that works once', async () => {
  const { checkpoint, score } = setUp();
  const answer = await score();
  assert.equal(answer.outcome, 'basket');
  assert.equal(answer.expires, 5 * MINUTE);
  assert.equal(answer.signals, undefined);
  assert.equal(await checkpoint.verify(answer.pass), true);
  assert.equal(await checkpoint.verify(answer.pass), false);
});

test('two checks of one pass at once: one wins', async () => {
  const { checkpoint, score } = setUp();
  const { pass } = await score();
  const results = await Promise.all([checkpoint.verify(pass), checkpoint.verify(pass)]);
  assert.deepEqual(results.sort(), [false, true]);
});

test('a pass expires', async () => {
  const { checkpoint, clock, score } = setUp();
  const { pass } = await score();
  clock.time += 5 * MINUTE;
  assert.equal(await checkpoint.verify(pass), false);
});

test('a challenge is not a pass, and a pass is not a challenge', async () => {
  const { checkpoint, send, start, score } = setUp();
  const { challenge, court } = await start();
  assert.equal(await checkpoint.verify(challenge), false);
  const { pass } = await score();
  assert.equal((await send('shot', { challenge: pass, trace: humanTrace(court, seeded(4)) })).status, 400);
});

test('an agent scores, gets no pass, no reason and no second shot', async () => {
  const { post, start } = setUp();
  const { challenge, court } = await start();
  const first = await post('shot', { challenge, trace: AGENTS.leap(court) });
  assert.deepEqual(first, { outcome: 'agent', shots: 0 });
  assert.equal((await post('shot', { challenge, trace: humanTrace(court, seeded(4)) })).outcome, 'expired');
});

test('explain shows the signals', async () => {
  const { post, start } = setUp({ explain: true });
  const { challenge, court } = await start();
  const answer = await post('shot', { challenge, trace: AGENTS.leap(court) });
  assert.ok(answer.signals.includes('jump'));
});

test('a trace longer than the server saw is an agent', async () => {
  const { post } = setUp();
  const { challenge, court } = await post('challenge', { aspect: 1.5 });
  assert.equal((await post('shot', { challenge, trace: humanTrace(court, seeded(4)) })).outcome, 'agent');
});

test('five misses, then expired', async () => {
  const { post, start } = setUp();
  const { challenge, court, shots } = await start();
  assert.equal(shots, 5);
  for (const left of [4, 3, 2, 1, 0]) {
    assert.deepEqual(await post('shot', { challenge, trace: missing(court) }), { outcome: 'miss', shots: left });
  }
  assert.deepEqual(await post('shot', { challenge, trace: missing(court) }), { outcome: 'expired', shots: 0 });
});

test('a challenge gives one pass, even to two shots at once', async () => {
  const { post, start } = setUp();
  const { challenge, court } = await start();
  const shoot = () => post('shot', { challenge, trace: humanTrace(court, seeded(4)) });
  const outcomes = (await Promise.all([shoot(), shoot()])).map((answer) => answer.outcome);
  assert.deepEqual(outcomes.sort(), ['basket', 'expired']);
});

test('a challenge expires', async () => {
  const { clock, post, start } = setUp();
  const { challenge, court } = await start();
  clock.time += 5 * MINUTE;
  assert.equal((await post('shot', { challenge, trace: humanTrace(court, seeded(4)) })).outcome, 'expired');
});

for (const [name, route, body] of [
  ['text that is not JSON', 'challenge', '{'],
  ['null', 'challenge', 'null'],
  ['a missing aspect', 'challenge', {}],
  ['a negative aspect', 'challenge', { aspect: -1 }],
  ['a forged challenge', 'shot', { challenge: 'e30.00' }],
  ['a challenge that refuses to be text', 'shot', { challenge: { toString: 1, valueOf: 1 } }],
]) {
  test(`400 for ${name}`, async () => assert.equal((await setUp().send(route, body)).status, 400));
}

test('400 for a malformed trace', async () => {
  const { send, start } = setUp();
  const { challenge } = await start();
  assert.equal((await send('shot', { challenge, trace: {} })).status, 400);
});

test('a body that breaks off is an error, not an empty request', async () => {
  const body = new ReadableStream({ start: (controller) => controller.error(new TypeError('cut')) });
  await assert.rejects(
    setUp().checkpoint.fetch(new Request('https://site.test/shot', { method: 'POST', body, duplex: 'half' })),
    {
      message: 'cut',
    },
  );
});

test('404 for other routes and methods', async () => {
  const { send } = setUp();
  assert.equal((await send('constructor', {})).status, 404);
  assert.equal((await send('challenge', undefined, { method: 'GET', body: undefined })).status, 404);
});

test('verify over HTTP needs the secret', async () => {
  const { send, score } = setUp();
  const { pass } = await score();
  const as = (authorization) => send('verify', { pass }, { headers: { authorization } });
  assert.equal((await send('verify', { pass })).status, 401);
  assert.equal((await as('Bearer wrong')).status, 401);
  assert.deepEqual(await (await as(`Bearer ${SECRET}`)).json(), { success: true });
  assert.deepEqual(await (await as(`Bearer ${SECRET}`)).json(), { success: false });
});

test('verify finds no valid pass in a malformed body', async () => {
  const { send } = setUp();
  for (const body of ['{', 'null', {}, { pass: 5 }]) {
    const answer = await send('verify', body, { headers: { authorization: `Bearer ${SECRET}` } });
    assert.deepEqual([answer.status, await answer.json()], [200, { success: false }]);
  }
});

test('widgets may call from any origin, browsers may not verify', async () => {
  const { send } = setUp();
  const preflight = (route) => send(route, undefined, { method: 'OPTIONS', body: undefined });
  const allowed = await preflight('shot');
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('access-control-allow-origin'), '*');
  assert.equal((await send('challenge', { aspect: 1 })).headers.get('access-control-allow-origin'), '*');
  assert.equal((await preflight('verify')).status, 404);
  assert.equal((await send('verify', {})).headers.get('access-control-allow-origin'), null);
});

test('runs on the real clock by default', async () => {
  const checkpoint = createCheckpoint({ secret: SECRET });
  const request = new Request('https://site.test/challenge', { method: 'POST', body: '{"aspect":1}' });
  assert.equal((await checkpoint.fetch(request)).status, 200);
});
