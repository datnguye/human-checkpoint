# 0003. Write the checkpoint as a fetch handler

- Status: Accepted
- Date: 2026-12-19

## Context

Sites run on many servers. `Request`, `Response` and Web Crypto are the same in Node, Deno, Bun, Cloudflare Workers and the browser. GitHub Pages can't run a server, but a page can call the handler directly.

## Decision

- The checkpoint is `(Request) → Response` with HMAC-SHA-256 from Web Crypto. `nodeListener` adapts it to `node:http`.
- Challenges and passes are signed, so they need no storage. Only used shots and passes are remembered, in memory, until they expire.
- Sites in other languages call `POST …/verify`, as they would with any captcha.

## Consequences

The demo runs the real checkpoint, not a copy. Several server processes don't share memory, so a pass could be used once on each: run one process, or send all checkpoint routes to the same one.

## Revisit when

A site needs several processes. Then the ledger moves to a shared store.
