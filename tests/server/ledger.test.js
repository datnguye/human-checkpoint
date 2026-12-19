import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ledger } from '../../src/server/ledger.js';

test('counts uses down, then refuses', () => {
  const ledger = new Ledger(100);
  assert.deepEqual(
    [1, 2, 3].map(() => ledger.use('a', 2, 0)),
    [1, 0, null],
  );
  assert.equal(ledger.use('b', 2, 0), 1);
});

test('an ended entry has no uses left', () => {
  const ledger = new Ledger(100);
  ledger.use('a', 5, 0);
  ledger.end('a');
  assert.equal(ledger.use('a', 5, 0), null);
});

test('forgets entries after their lifetime', () => {
  const ledger = new Ledger(100);
  ledger.use('a', 1, 0);
  ledger.use('b', 1, 50);
  ledger.use('c', 1, 120);
  assert.equal(ledger.size, 2);
});
