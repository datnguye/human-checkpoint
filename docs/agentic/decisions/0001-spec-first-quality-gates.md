# 0001. Put the contract first and every change through the gates

- Status: Accepted
- Date: 2026-12-19

## Context

Agents do most of the building. Without a written contract they build from guesses, and reviewers judge by taste.

## Decision

- A `src/` change comes with a contract change and a test change. `spec-guard` enforces it in the Stop hook.
- 100% line coverage of `src/`, measured by `c8` in Node and in a real Chromium; `biome ci` is clean.
- Commit subjects are one conventional line of at most 72 characters. `commit-guard` enforces it.

## Consequences

Every change can be checked against a sentence. A pure refactor says so and skips the contract change.

## Revisit when

The gates stop more good changes than bad ones.
