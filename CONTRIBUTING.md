# Contributing

The contract comes first, the mockup shows it, the code follows, and tests prove they agree. Change behaviour without touching `docs/agentic/spec.md` and the Stop hook will politely refuse to let you go home.

1. **Propose:** `/spec <change>` writes the proposal, the spec change, the ontology terms and, when needed, a decision.
2. **Show:** `/mockup <change>` when a person will see it.
3. **Build:** `/build <proposal>`, tests first.
4. **Check and review:** `/verify`, then `/review`.
5. **Ship:** `/ship` commits one conventional line and asks before pushing. Merge commits need a conventional subject too.

A pure refactor skips step 1; say so in the pull request.

## Setup

You need Node 22.12 or later.

```sh
git clone https://github.com/datnguye/human-checkpoint.git
cd human-checkpoint
git config core.hooksPath .claude/githooks
npm install
npx playwright install chromium firefox webkit
```
