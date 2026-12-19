import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTrace } from '../../src/rules/trace.js';
import { COURT, humanTrace, seeded } from '../traces.js';

const good = humanTrace(COURT, seeded(3));
const { x, y } = COURT.ball;

test('a recorded trace is accepted', () => assert.equal(isTrace(good, COURT.ball), true));

for (const [name, change] of [
  ['no approach', { approach: undefined }],
  ['a long approach', { approach: Array(301).fill([x, y, 0]) }],
  ['one pull sample', { pull: [[x, y, 9999]] }],
  ['a long pull', { pull: Array(4001).fill([x, y, 9999]) }],
  ['samples that are not arrays', { pull: ['abc', 'abc'] }],
  [
    'short samples',
    {
      pull: [
        [x, y],
        [x, y],
      ],
    },
  ],
  [
    'text for numbers',
    {
      pull: [
        [x, y, '9999'],
        [x, y, '9999'],
      ],
    },
  ],
  [
    'endless numbers',
    {
      pull: [
        [x, y, 9999],
        [x, 1e300, 9999],
      ],
    },
  ],
  [
    'time running back',
    {
      pull: [
        [x, y, 9999],
        [x, y, 9998],
      ],
    },
  ],
  [
    'a pull before the approach',
    {
      pull: [
        [x, y, 0],
        [x, y, 1],
      ],
    },
  ],
  [
    'a pull that starts off the ball',
    {
      pull: [
        [x + 61, y, 9999],
        [x, y, 9999],
      ],
    },
  ],
  ['an unknown pointer', { pointer: 'telepathy' }],
  ['trusted as text', { trusted: 'yes' }],
  ['webdriver missing', { webdriver: undefined }],
]) {
  test(`refuses ${name}`, () => assert.equal(isTrace({ ...good, ...change }, COURT.ball), false));
}

for (const value of [null, undefined, 'trace', 7]) {
  test(`refuses ${value}`, () => assert.equal(isTrace(value, COURT.ball), false));
}
