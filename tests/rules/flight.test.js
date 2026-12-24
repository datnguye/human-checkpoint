import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aim } from '../../docs/site/demo/agents.js';
import { BALL_RADIUS, HEIGHT, NET_DEPTH, RIM_RADIUS } from '../../src/rules/court.js';
import { fly, pullOf, solidsOf } from '../../src/rules/flight.js';
import { COURT } from '../traces.js';

const { ball, hoop } = COURT;
const good = aim(COURT);
const FLOOR = HEIGHT - BALL_RADIUS;
const mirrored = (x) => 2 * ball.x - x;

/** The hoop moved so that a good pull comes down `across` units from its centre, towards the backboard. */
const landing = (across) => fly(ball, { ...hoop, x: hoop.x - across }, good);

test('a good pull is a swish, on the way down', () => {
  const { path, basket, hits } = fly(ball, hoop, good);
  assert.ok(path[basket].y >= hoop.y && path[basket - 1].y < hoop.y);
  assert.ok(Math.abs(path[basket].x - hoop.x) < RIM_RADIUS);
  assert.ok(hits.every(({ step, hoop: onHoop }) => !onHoop && step > basket));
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

test('a ball that came up through the net counts when it falls back in', () => {
  const { path, basket } = fly({ x: 118.7, y: 703 }, { x: 335.4, y: 289.8 }, { x: -105, y: 204 });
  const up = path.findIndex(({ y }) => y < 289.8);
  assert.ok(Math.abs(path[up].x - 335.4) < RIM_RADIUS);
  assert.ok(basket > up);
});

test('a ball on the near rim bounces back up and misses', () => {
  const { path, basket, hits } = landing(-RIM_RADIUS - 10);
  assert.equal(basket, -1);
  assert.equal(hits[0].hoop, true);
  assert.ok(path[hits[0].step + 5].y < path[hits[0].step].y);
});

test('a bank shot off the backboard turns back and counts', () => {
  const { path, basket, hits } = landing(66);
  assert.equal(hits[0].hoop, true);
  assert.ok(basket > hits[0].step);
  assert.ok(path[hits[0].step].x - path[hits[0].step - 1].x > path[hits[0].step + 1].x - path[hits[0].step].x);
});

test('the backboard is on the side away from the ball', () => {
  const left = { x: mirrored(hoop.x), y: hoop.y };
  const there = fly(ball, hoop, good).path;
  const back = fly(ball, left, { x: -good.x, y: good.y }).path;
  assert.equal(there.length, back.length);
  for (const [i, { x, y }] of there.entries()) {
    assert.ok(Math.abs(mirrored(x) - back[i].x) < 1e-6 && Math.abs(y - back[i].y) < 1e-6);
  }
});

test('the net slows the ball down', () => {
  const { path, basket } = fly(ball, hoop, good);
  const out = path.findIndex(({ y }, i) => i > basket && y > hoop.y + NET_DEPTH);
  assert.ok(path[out].y - path[out - 1].y < 0.8 * (path[basket].y - path[basket - 1].y));
});

test('the ball bounces on the floor, lower every time', () => {
  const { path, hits, floor } = fly(ball, hoop, good);
  const bounces = hits.filter((hit) => !hit.hoop).map(({ step }) => step);
  assert.equal(bounces[0], floor);
  assert.equal(bounces.length, 3);
  const top = (from, to) => Math.min(...path.slice(from, to).map(({ y }) => y));
  assert.ok(top(0, bounces[0]) < top(bounces[0], bounces[1]));
  assert.ok(top(bounces[0], bounces[1]) < top(bounces[1], bounces[2]));
});

test('the ball never enters anything solid', () => {
  for (let across = -140; across <= 140; across += 4) {
    const target = { ...hoop, x: hoop.x - across };
    for (const { x, y } of fly(ball, target, good).path) {
      assert.ok(y <= FLOOR + 1e-6);
      for (const { x1, y1, x2, y2, thickness } of solidsOf(ball, target)) {
        const nearX = Math.min(Math.max(x, x1), x2);
        const nearY = Math.min(Math.max(y, y1), y2);
        assert.ok(Math.hypot(x - nearX, y - nearY) > BALL_RADIUS + thickness - 8);
      }
    }
  }
});

test('a hit squashes the ball and changes its spin', () => {
  const { path, floor } = fly(ball, hoop, good);
  const turning = (i) => path[i + 1].turn - path[i].turn;
  assert.equal(path[floor - 1].squash, 0);
  assert.ok(path[floor].squash > 0.05 && path[floor + 30].squash < 0.01);
  assert.ok(Math.abs(turning(floor + 1) - turning(floor - 3)) > 1e-4);
});

test('a pull is cut at 240 units', () => {
  assert.deepEqual(fly(ball, hoop, { x: 0, y: 900 }), fly(ball, hoop, { x: 0, y: 240 }));
});

test('every flight ends, on the floor or past the sides', () => {
  const away = fly(ball, hoop, { x: 240, y: 10 });
  assert.ok(away.path.length < 900);
  assert.equal(away.floor, away.hits[0].step);
  for (const pull of [
    { x: 0, y: 240 },
    { x: 0, y: -240 },
    { x: 200, y: 100 },
  ]) {
    assert.ok(fly(ball, hoop, pull).path.length < 900);
  }
});

test('pullOf goes from the first to the last sample', () => {
  const samples = [
    [10, 20, 0],
    [99, 99, 5],
    [13, 60, 9],
  ];
  assert.deepEqual(pullOf(samples), { x: 3, y: 40 });
});
