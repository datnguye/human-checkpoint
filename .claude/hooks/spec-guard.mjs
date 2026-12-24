#!/usr/bin/env node
/** A src/ change must come with a contract change and a test change: a Stop hook (--hook) or a CLI (--base <ref>). */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readHookInput } from './hook-input.mjs';

const CONTRACT = ['docs/agentic/spec.md', 'docs/agentic/ontology.md', 'docs/agentic/decisions/', 'docs/agentic/proposals/'];

/** The NUL-separated entries git prints; a failing git stops the guard instead of passing it. */
export function gitEntries(args, run) {
  const result = run('git', args);
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.split('\0').filter(Boolean);
}

/** Every path changed in the working tree, plus every path changed since `base` when given. */
export function changedFiles(base, run) {
  const files = new Set(gitEntries(['status', '--porcelain', '-z', '--no-renames', '--untracked-files=all'], run).map((entry) => entry.slice(3)));
  if (base) {
    const [fork] = gitEntries(['merge-base', base, 'HEAD'], run);
    gitEntries(['diff', '--name-only', '-z', '--no-renames', fork.trim()], run).forEach((f) => files.add(f));
  }
  return files;
}

export function problems(files) {
  const all = [...files];
  if (!all.some((f) => f.startsWith('src/'))) return [];
  const missing = [];
  if (!all.some((f) => CONTRACT.some((c) => f.startsWith(c)))) missing.push('src/ changed with no contract change (spec, ontology, decisions or proposals): run /spec');
  if (!all.some((f) => f.startsWith('tests/'))) missing.push('src/ changed with no test change under tests/');
  return missing;
}

/** 0 when specified and tested; 2 blocks the Stop hook once, 1 fails the CLI. */
export function main(argv, { stdin, run, stderr }) {
  const hook = argv.includes('--hook');
  if (hook && readHookInput(stdin()).stop_hook_active) return 0;
  const at = argv.indexOf('--base');
  const found = problems(changedFiles(at >= 0 ? argv[at + 1] : null, run));
  found.forEach((p) => stderr(p));
  if (!found.length) return 0;
  return hook ? 2 : 1;
}

/* node:coverage disable */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });
  process.exitCode = main(process.argv.slice(2), { stdin: () => fs.readFileSync(0, 'utf8'), run, stderr: console.error });
}
/* node:coverage enable */
