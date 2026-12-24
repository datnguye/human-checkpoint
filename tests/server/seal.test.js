import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeal } from '../../src/server/seal.js';

const { seal, open, isSecret } = createSeal('a'.repeat(32));

test('opens what it sealed', async () => assert.deepEqual(await open(await seal({ id: 'x' })), { id: 'x' }));

test('refuses what it did not seal', async () => {
  const sealed = await seal({ id: 'x' });
  const [body, signature] = sealed.split('.');
  const other = await createSeal('b'.repeat(32)).seal({ id: 'x' });
  for (const text of [
    other,
    `${btoa('{"id":"y"}')}.${signature}`,
    body,
    `${sealed}.x`,
    `${body}.zz`,
    '',
    null,
    {},
    { toString: 1 },
    [sealed],
  ]) {
    assert.equal(await open(text), null);
  }
});

test('knows its secret', async () => {
  assert.equal(await isSecret('a'.repeat(32)), true);
  assert.equal(await isSecret('a'.repeat(31)), false);
});

test('refuses a short secret', () => {
  for (const secret of ['short', undefined]) assert.throws(() => createSeal(secret), /32 characters/);
});
