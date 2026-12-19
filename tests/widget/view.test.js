import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createView } from '../../src/widget/view.js';

test('the court fills a window of its own shape', () => {
  const view = createView(1600, 1000, { width: 1600 });
  assert.deepEqual([view.scale, view.left, view.top], [1, 0, 0]);
});

test('the court is centred in any other window, and points map back', () => {
  const view = createView(800, 1000, { width: 1600 });
  assert.deepEqual([view.scale, view.left, view.top], [0.5, 0, 250]);
  assert.deepEqual(view.toCourt(400, 500), [800, 500]);
});
