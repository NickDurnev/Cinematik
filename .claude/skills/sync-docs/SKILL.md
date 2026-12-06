---
name: sync-docs
description: Use after any code change in `apps/api` or `apps/web`, before the PR, to update the docs the change made untrue ("sync docs", "update docs", "docs are stale").
---

# Sync docs

Docs describe how the product works now. Index and reading order: [docs/README.md](../../../docs/README.md). Docs never list bugs or link issues.

## Steps

1. List the change: `git diff origin/dev...HEAD --stat`, then `git diff origin/dev...HEAD`, plus `git diff HEAD` for uncommitted work.
2. Map each change to its doc:

   | Change | Doc |
   | --- | --- |
   | REST route, DTO, response, guard on a route | `docs/api-contract.md`, then `make openapi` (API running) for `docs/openapi.json` |
   | Socket event, payload, room | `docs/socket-contract.md` |
   | Pair, session, swipe or match behaviour | `docs/pairs-flow.md` |
   | Table, column, enum, migration | `docs/data-model.md` |
   | Login, tokens, guards, cookies | `docs/auth.md` |
   | Module, layer, request path | `docs/architecture.md` |
   | Page, route, provider, service, hook, store, theming, i18n setup | `docs/web-structure.md` |
   | Make target, script, env variable, port, seeded user, stage | `docs/local-dev.md` (and `CLAUDE.md` for a Make target) |
   | A domain term | `docs/glossary.md` |
   | Something that surprises a developer and keeps doing so | `docs/known-traps.md` |
   | A convention an agent must follow | the matching file in `.claude/rules/` |

3. Edit each affected doc. Change only what the diff made untrue. Link to the doc that owns a fact; do not copy it.
4. Run `scripts/check-socket-contract.sh`.
5. Check links and paths (below).

## Done

- Every changed route, event, table, page and Make target in the diff is covered by a doc.
- `scripts/check-socket-contract.sh` exits 0.
- Every relative link in the docs you edited resolves, and every path you wrote exists (`ls <path>`).
- No doc describes a fault or links an issue. A fault goes to a GitHub issue; a security-relevant fault goes to the maintainer privately.
