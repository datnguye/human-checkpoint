import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aim } from '../../docs/site/demo/agents.js';
import { RIM_RADIUS } from '../../src/rules/court.js';
import { fly, pullOf } from '../../src/rules/flight.js';
import { COURT } from '../traces.js';

const { ball, hoop } = COURT;
const good = aim(COURT);

test('a good pull is a basket, on the way down', () => {
  const { path, basket } = fly(ball, hoop, good);
  assert.ok(path[basket].y >= hoop.y && path[basket - 1].y < hoop.y);
  assert.ok(Math.abs(path[basket].x - hoop.x) < RIM_RADIUS);
});

test('no pull, a weak pull and a wrong way pull miss', () => {
  for (const pull of [
    { x: 0, y: 0 },
    { x: good.x / 2, y: good.y / 2 },
    { x: -good.x, y: good.y },
  ]) {
    assert.equal(fly(ball, hoop, pull).basket, -1);
  }
});

test('the ball bounces off the rim', () => {
  const offset = { ...hoop, x: hoop.x - RIM_RADIUS };
  const { path } = fly(ball, offset, good);
  const apex = path.findIndex((p, i) => i > 0 && p.y > path[i - 1].y);
  assert.ok(path.some((p, i) => i > apex && p.y < path[i - 1].y));
});

test('a pull is cut at 240 units', () => {
  assert.deepEqual(fly(ball, hoop, { x: 0, y: 900 }), fly(ball, hoop, { x: 0, y: 240 }));
});

test('every flight ends', () => {
  assert.ok(fly(ball, hoop, { x: 240, y: -240 }).path.length < 1000);
  assert.ok(fly(ball, hoop, { x: 0, y: 240 }).path.at(-1).y > 1000);
});

test('pullOf goes from the first to the last sample', () => {
  assert.deepEqual(
    pullOf([
      [10, 20, 0],
      [99, 99, 5],
      [13, 60, 9],
    ]),
    { x: 3, y: 40 },
  );
});
