import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const completed = (status = 0, stdout = '', stderr = '') => ({ status, stdout, stderr });

/** A spawnSync stand-in that answers by command prefix and records every call. */
export function fakeRun(replies = []) {
  const calls = [];
  const run = (cmd, args) => {
    const call = [cmd, ...args];
    calls.push(call);
    const hit = replies.find(([prefix]) => prefix.every((word, i) => call[i] === word));
    return hit ? hit[1] : completed();
  };
  return Object.assign(run, { calls });
}

export function collector() {
  const lines = [];
  return Object.assign((line) => lines.push(line), { lines });
}

export function makeRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'human-checkpoint-test-'));
  fs.mkdirSync(path.join(root, 'docs/agentic/proposals'), { recursive: true });
  fs.mkdirSync(path.join(root, 'docs/mockup'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/agentic/proposals/0000-template.md'), '# template\n');
  fs.writeFileSync(path.join(root, 'docs/agentic/ontology.md'), '# Ontology\n\n## Retired terms\n\n| Retired | Use |\n|---|---|\n');
  return root;
}

export const write = (root, rel, text) => fs.writeFileSync(path.join(root, rel), text);
