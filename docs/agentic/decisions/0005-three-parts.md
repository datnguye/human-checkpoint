# 0005. Split the code into widget, rules and server

- Status: Accepted
- Date: 2026-12-19

## Context

The widget draws the same flight the server judges. Two copies of the physics would drift apart, and visitors would see baskets the server calls misses.

## Decision

- `src/rules/` holds the court, the flight, the trace and the motion as pure functions. `src/widget/` and `src/server/` both use it and never each other.
- `src/rules/` touches no browser, network, clock or random source; they are passed in.
- The flight uses only `+ − × ÷` and `Math.sqrt` / `Math.hypot` on a fixed time step, so every engine agrees to well under a pixel.
- `tests/` mirrors `src/`. Widget tests run in a real Chromium.

## Consequences

The rules are public in the widget's source. That's fine: the secret signs, it doesn't hide the rules.

## Revisit when

The motion rules must be kept private.
