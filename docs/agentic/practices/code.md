# Code practices

What a change in `src/` must get right. `code-reviewer` walks every item and cites its number.

1. **No runtime dependencies.** Development ones are `biome`, `c8` and `playwright`; anything else needs a decision.
2. **Three parts** ([0005](../decisions/0005-three-parts.md)): `widget` → `rules` ← `server`, one job per file.
3. **Pure rules.** Time and randomness are passed in.
4. **Never trust the widget.** Everything in a request is checked: types, finite numbers, sizes, order in time.
5. **No leaks.** Secrets and reasons stay on the server; only `explain` shows signals.
6. **Used once.** Between checking and marking a challenge or pass as used there is no `await`.
7. **Clean up.** Every listener, timer and animation frame ends with the court.
8. **No inline comments** except a `lazy:` marker or a real *why*. Names do the explaining.
9. **No speculative options** or config nobody sets.
10. **Tests fail without the change,** sit at the same path under `tests/`, and share helpers instead of copying them.
