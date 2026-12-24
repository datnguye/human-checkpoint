import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changedFiles, gitEntries, main, problems } from '../../.claude/hooks/spec-guard.mjs';
import { collector, completed, fakeRun } from '../helpers.mjs';

const statusRun = (...paths) => fakeRun([
  [['git', 'status'], completed(0, paths.map((p) => `?? ${p}\0`).join(''))],
  [['git', 'merge-base'], completed(0, 'abc123\n')],
]);

test('a failing git is an error, not an empty change', () => {
  assert.throws(() => gitEntries(['log'], fakeRun([[['git'], completed(1, '', 'bad ref')]])), /git log failed: bad ref/);
});

test('changedFiles reads both sides of a rename, names with spaces and the base diff', () => {
  const run = fakeRun([
    [['git', 'status'], completed(0, 'D  src/old.js\0A  new.js\0 M tests/a b.js\0')],
    [['git', 'merge-base'], completed(0, 'abc123\n')],
    [['git', 'diff'], completed(0, 'docs/agentic/spec.md\0')],
  ]);
  assert.deepEqual(changedFiles('main', run), new Set(['src/old.js', 'new.js', 'tests/a b.js', 'docs/agentic/spec.md']));
  assert.ok(run.calls.some((c) => c.join(' ') === 'git diff --name-only -z --no-renames abc123'));
});

test('changedFiles without a base skips the diff', () => {
  const run = statusRun('src/a.js');
  assert.deepEqual(changedFiles(null, run), new Set(['src/a.js']));
  assert.ok(run.calls.every((c) => c[1] === 'status'));
});

for (const [files, count] of [
  [[], 0], [['docs/agentic/spec.md'], 0],
  [['src/a.js', 'tests/a.js', 'docs/agentic/spec.md'], 0],
  [['src/a.js', 'tests/a.js', 'docs/agentic/decisions/0009-x.md'], 0],
  [['src/a.js', 'tests/a.js'], 1], [['src/a.js', 'docs/agentic/ontology.md'], 1], [['src/a.js'], 2],
]) {
  test(`problems(${files.join(', ')})`, () => assert.equal(problems(new Set(files)).length, count));
}

for (const [argv, paths, code] of [
  [['--hook'], ['src/a.js'], 2], [[], ['src/a.js'], 1],
  [['--base', 'main'], ['src/a.js', 'tests/t.js', 'docs/agentic/spec.md'], 0], [['--base'], ['README.md'], 0],
]) {
  test(`main ${argv.join(' ')} → ${code}`, () => assert.equal(main(argv, { stdin: () => '{}', run: statusRun(...paths), stderr: collector() }), code));
}

test('the Stop hook never blocks twice', () => {
  assert.equal(main(['--hook'], { stdin: () => '{"stop_hook_active": true}', run: statusRun('src/a.js'), stderr: collector() }), 0);
});
