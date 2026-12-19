---
name: mockup-review
description: Change docs/mockup/checkpoint.html (the approved look) and loop the ui-reviewer until it reports SHIP. Use for any change a person will see, before the code is built to match.
---

# Mockup review

1. **Read** the spec sections the change touches, `docs/agentic/ontology.md` and `docs/agentic/practices/ui.md`.
2. **Edit** `docs/mockup/checkpoint.html`.
3. **Look** at it in a browser, light and dark.
4. **Review:** run the `ui-reviewer` subagent with the round number and the ledger `temp/mockup-ledger.md` (same format as `temp/review-ledger.md`, see `/review`). Add its findings to the ledger.
5. Fix every open blocker and major, then repeat 3-4. Stop at `SHIP`, or after 5 rounds, listing what's left for the user.
