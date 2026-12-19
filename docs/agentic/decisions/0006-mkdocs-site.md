# 0006. Build the demo and the docs with MkDocs Material

- Status: Accepted
- Date: 2026-12-19

## Context

The demo needs a public page and the docs need a home. GitHub Pages serves static files only.

## Decision

- `docs/site/` is an MkDocs Material site, deployed to GitHub Pages from `main`. The demo is its first page. It looks like a 1970s basketball poster: cream paper, rust and mustard stripes, slab letters.
- `docs/site/src` is a link to `src/`, so the site runs the real widget and the real checkpoint, in the page.

## Consequences

One site for playing and reading. Building it needs Python (`uv`); the library doesn't. In the demo the secret is in the page, so its verdicts protect nothing.

## Revisit when

The demo needs a real server.
