---
name: release
description: Cut a release - fold shipped proposals into the spec, pick the version, write notes from the commits. Maintainers only; never pushes.
---

# Release

1. Run `/verify`. Stop on red.
2. For each proposal marked `Shipped` in `docs/agentic/proposals/`: check its spec delta is in `docs/agentic/spec.md`, then delete the proposal (only `0000-template.md` and drafts stay).
3. Pick the version (semver: `feat` → minor, `fix` → patch, `!` → major). The tag is the version: `release.yml` publishes it to npm and jsDelivr serves it from there, so `package.json` stays at `0.0.0`.
4. Write the release notes from `git log <last tag>..HEAD --oneline`, grouped by type.
5. Commit any changes as `chore: release <version>` and show the user the notes. Tagging and pushing are the user's.
