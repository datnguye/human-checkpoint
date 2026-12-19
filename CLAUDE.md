# human-checkpoint

A basketball game instead of a captcha: a Web Component for any page, and a server handler that tells humans from agents by how they pull the ball.

- **Contract:** `docs/agentic/spec.md` (behaviour), `docs/agentic/ontology.md` (words; retired terms are banned), `docs/agentic/decisions/` (why), `docs/agentic/proposals/` (changes on the way in), `docs/agentic/practices/` (checklists every review walks). The approved look: `docs/mockup/checkpoint.html`.
- **Spec first.** A `src/` change comes with a contract change and a test change; the Stop hook and `spec-guard` enforce it. A change a person sees updates the mockup first.

## Commands

| Command | What it does |
|---|---|
| `npm start` | The docs and the demo, on http://localhost:8000 (needs `uv`) |
| `npm run lint` | Format and lint (`npm run format` fixes) |
| `npm test` | Every test, in Node, Chromium, Firefox and WebKit, 100% coverage of `src/` (`npx playwright install chromium firefox webkit` once) |
| `node .claude/hooks/check.mjs` | Script syntax, proposal names, retired terms |
| `node .claude/hooks/spec-guard.mjs [--base <ref>]` | `src/` changed → contract and tests must change too |

## SDLC harness

| Kind | Name | Use |
|---|---|---|
| Command | `/spec <change>` | Proposal + spec change + ontology (+ decision, + mockup), no code |
| Command | `/mockup <change>` | Change the mockup and loop `ui-reviewer` until SHIP |
| Command | `/build <proposal>` | Tests first → code → verify → reviews → commit |
| Command | `/review [--fresh] [base]` | Reviewers in parallel, sharing the ledger `temp/review-ledger.md` |
| Command | `/ship [subject]` | Verify, spec guard, conventional commit, ask before push |
| Command | `/drive <proposal>` | Loop over `deliver` with the open checklist every round |
| Skill | `/verify`, `/release` | All checks; cut a release |
| Hook | `check.mjs`, `commit-guard.mjs`, `spec-guard.mjs` | Checks after edits; one-line conventional commits; contract moves with code |

## Layout

```
src/            3 parts: widget → rules ← server
  widget/       index.js, element.js, game.js, scene.js, view.js: what a visitor sees
  rules/        court.js, flight.js, trace.js, motion.js: the game and the verdict, pure
  server/       checkpoint.js, seal.js, ledger.js, node.js: routes, signatures, what's used up
tests/          mirrors src/; hooks/ tests the hooks
docs/agentic/   the contract
docs/site/      the MkDocs site on GitHub Pages; demo/ plays the game and its agents, src links to src/
docs/mockup/    checkpoint.html, the approved look
.claude/        hooks/, githooks/, agents/, commands/, skills/, settings.json
```
