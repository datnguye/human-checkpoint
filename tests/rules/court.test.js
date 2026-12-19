import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aim } from '../../docs/site/demo/agents.js';
import { createCourt } from '../../src/rules/court.js';
import { fly } from '../../src/rules/flight.js';
import { seeded } from '../traces.js';

for (const [shape, aspect] of [
  ['phone', 0.46],
  ['laptop', 1.6],
  ['cinema', 9],
]) {
  test(`500 ${shape} courts are inside the limits and solvable`, () => {
    const random = seeded(7);
    for (let i = 0; i < 500; i += 1) {
      const { width, hoop, ball } = createCourt(aspect, random);
      assert.ok(width >= 450 && width <= 2400);
      assert.ok(hoop.x >= 120 && hoop.x <= width - 120 && ball.x >= 70 && ball.x <= width - 70);
      assert.ok(hoop.y >= 160 && hoop.y <= 300 && ball.y >= 700 && ball.y <= 760);
      const apart = Math.abs(hoop.x - ball.x);
      assert.ok(apart >= 199.9 && apart <= 700.1);
      assert.ok(fly(ball, hoop, aim({ ball, hoop })).basket > 0);
    }
  });
}

test('the hoop is on either side of the ball', () => {
  const random = seeded(7);
  const sides = Array.from({ length: 50 }, () => createCourt(0.46, random)).map(({ hoop, ball }) => hoop.x > ball.x);
  assert.ok(sides.includes(true) && sides.includes(false));
});

test('the hoop and the ball move between courts', () => {
  const random = seeded(1);
  assert.notDeepEqual(createCourt(1, random), createCourt(1, random));
});
