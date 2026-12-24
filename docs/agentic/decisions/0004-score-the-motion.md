# 0004. Score the motion on the server with named rules

- Status: Accepted
- Date: 2026-12-19

## Context

Browser agents drag with a handful of events, often in a straight line at a constant speed, and arrive at the ball without travelling there. People wobble, speed up and slow down, and correct their aim when they see the dotted flight. A trained model would need recordings of real visitors, which don't exist yet.

## Decision

- The server recomputes the flight and scores the trace with weighted, named signals. Facts no human can produce weigh 100; habits weigh less, so it takes at least 2.
- The random hoop and ball make a recorded shot useless on the next challenge.
- The time between challenge and shot is measured on the server.
- Nothing but the shape of the window, the pointer samples around one shot, the pointer type, and the browser's trusted and `webdriver` flags is collected, and nothing is kept.

## Consequences

Every verdict can be explained and tested. The thresholds come from simulated traces, not from measured visitors. An agent written for this checkpoint, with curved, trembling, self-correcting motion, passes: this raises the cost of automation, it doesn't end it. High-value actions need rate limits and other checks as well.

## Revisit when

There are enough consented recordings of humans and agents to measure false positives.
