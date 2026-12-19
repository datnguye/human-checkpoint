---
name: verify
description: Run every check (format, lint, tests with 100% coverage, hooks, proposal names, retired terms, spec guard) and fix failures until all pass. Use before declaring any change done.
---

# Verify

Run these in order and stop at the first failure:

1. `node .claude/hooks/check.mjs` and `node --test 'tests/hooks/*.test.mjs'`
2. `npm run lint`
3. `npm test` (needs `npx playwright install chromium firefox webkit` once)
4. If the widget or the demo changed: run `npm start`, play it and walk `docs/agentic/practices/ui.md`.
5. `node .claude/hooks/spec-guard.mjs`

When something fails, fix the cause; change a test only when the test is wrong; never lower the coverage bar. For a coverage gap, first ask whether the branch can happen: delete code that can't.

Report the results in one short block.
