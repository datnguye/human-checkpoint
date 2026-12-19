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
      for (const { x } of [hoop, ball]) assert.ok(x >= 120 && x <= width - 120);
      assert.ok(hoop.y >= 160 && hoop.y <= 300 && ball.y >= 700 && ball.y <= 760);
      assert.ok(Math.abs(hoop.x - ball.x) <= 700);
      assert.ok(fly(ball, hoop, aim({ ball, hoop })).basket > 0);
    }
  });
}

test('the hoop and the ball move between courts', () => {
  const random = seeded(1);
  assert.notDeepEqual(createCourt(1, random), createCourt(1, random));
});
