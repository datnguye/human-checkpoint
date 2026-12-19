import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGENTS } from '../../docs/site/demo/agents.js';
import { createCourt } from '../../src/rules/court.js';
import { fly, pullOf } from '../../src/rules/flight.js';
import { judge } from '../../src/rules/motion.js';
import { isTrace } from '../../src/rules/trace.js';
import { COURT, humanTrace, seeded } from '../traces.js';

const LONG = 60_000;
const human = humanTrace(COURT, seeded(5));
const signals = (change, elapsed = LONG) => judge({ ...human, ...change }, elapsed).signals;
const pullOfPoints = (points, step = 16) => points.map(([px, py], i) => [px, py, 5000 + i * step]);
const line = (count, at) => Array.from({ length: count }, (_, i) => at(i / (count - 1)));

test('200 simulated humans score and pass', () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const random = seeded(seed);
    const court = createCourt(0.45 + random() * 2, random);
    const trace = humanTrace(court, random);
    assert.ok(isTrace(trace, court.ball));
    assert.ok(fly(court.ball, court.hoop, pullOf(trace.pull)).basket > 0, `seed ${seed} missed`);
    const verdict = judge(trace, LONG);
    assert.equal(verdict.agent, false, `seed ${seed}: ${verdict.signals}`);
  }
});

for (const [name, play] of Object.entries(AGENTS)) {
  test(`the ${name} agent scores but doesn't pass`, () => {
    const random = seeded(11);
    for (let i = 0; i < 100; i += 1) {
      const court = createCourt(1.5, random);
      const trace = play(court);
      assert.ok(isTrace(trace, court.ball));
      assert.ok(fly(court.ball, court.hoop, pullOf(trace.pull)).basket > 0);
      assert.equal(judge(trace, LONG).agent, true);
    }
  });
}

test('a human trace fires nothing', () => assert.deepEqual(signals({}), []));
test('untrusted', () => assert.deepEqual(signals({ trusted: false }), ['untrusted']));
test('webdriver', () => assert.deepEqual(signals({ webdriver: true }), ['webdriver']));

test('clock allows 50 ms', () => {
  const length = human.pull.at(-1)[2] - human.approach[0][2];
  assert.deepEqual(signals({}, length - 51), ['clock']);
  assert.deepEqual(signals({}, length - 49), []);
  assert.deepEqual(signals({ approach: [], pointer: 'touch' }, 10), ['clock']);
});

test('few, jump and rushed', () => {
  const found = signals({
    pull: pullOfPoints([
      [700, 730],
      [650, 900],
    ]),
  });
  for (const name of ['few', 'jump', 'rushed']) assert.ok(found.includes(name));
});

test('rushed alone', () => {
  const start = human.pull[0][2];
  const pull = human.pull.map(([x, y, t]) => [x, y, start + (t - start) / 100]);
  assert.deepEqual(signals({ pull }), ['rushed']);
});

test('approach: a mouse has to travel, a finger does not', () => {
  assert.deepEqual(signals({ approach: [] }), ['approach']);
  assert.deepEqual(signals({ approach: [], pointer: 'touch' }), []);
});

test('even, straight and oneway', () => {
  const pull = pullOfPoints(line(20, (s) => [700, 730 + 190 * s]));
  const found = signals({ pull });
  for (const name of ['even', 'straight', 'oneway', 'smooth']) assert.ok(found.includes(name));
});

test('a pull without movement is judged, not divided by zero', () => {
  assert.ok(signals({ pull: pullOfPoints(line(20, () => [700, 730])) }).includes('oneway'));
});

test('a quick straight flick by a human passes', () => {
  const heights = [730, 734, 747, 769, 807, 838, 873, 892, 908, 913, 920];
  const pull = pullOfPoints(heights.map((y) => [700, y]));
  const verdict = judge({ ...human, pull }, LONG);
  assert.deepEqual(verdict, { agent: false, signals: ['straight', 'oneway'] });
});
