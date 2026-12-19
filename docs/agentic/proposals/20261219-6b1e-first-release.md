# 20261219-6b1e. First release

- Status: Shipped
- Author: Dat Nguyen
- Spec sections touched: all

## Problem

Forms get filled in by agents. Picking out traffic lights annoys people, and agents are good at it. A short game is more fun, and how someone plays it says more than whether they win.

## Verified facts

- Node 22 runs `Request`, `Response`, Web Crypto and the test runner without packages.
- Chromium under Playwright sets `navigator.webdriver`; the flag can be turned off, so the motion must be judged as well.

## Proposal

Build everything in `docs/agentic/spec.md`, in this order: rules, server, widget, demo, GitHub Pages.

## Spec change

The whole of `docs/agentic/spec.md`.

## Tests

- Court: 500 random courts in 3 window shapes, all inside the limits and all solvable.
- Motion: each signal alone, 3 kinds of agents rejected, 200 simulated humans accepted.
- Server: forged, expired, replayed and concurrent challenges and passes.
- Widget: in Chromium, with a real mouse: a wobbly one passes, straight and jumping ones don't.

## Out of scope

- A trained model, and collecting recordings to train one.
- Sound.
- A store shared by several server processes.
- Publishing to npm: sites install from the Git tag.

## Open questions

How often are real humans rejected? That needs recordings, see [0004](../decisions/0004-score-the-motion.md).
