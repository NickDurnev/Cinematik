# Commit conventions

- Conventional Commits, enforced by commitlint (`commitlint.config.js`): `type(scope): subject`.
- Types: build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test.
- Scopes: `api`, `web`, `repo`, `deps`, `docs`. Use `repo` for root files (Makefile, scripts, `.claude/`, root config) and changes across both apps.
- Lower-case subject, imperative, no full stop.
- The header and every body and footer line must be 100 characters or fewer. Wrap the body by hand.
- Review the style first: `git log --oneline -10`.
- One logical change per commit. Stage specific files; never `git add -A` or `git add .`.
- The husky hooks run on every commit: lint-staged (`biome check --write` on staged JS/TS) and commitlint. Never use `--no-verify`. If a hook fails, fix the cause and make a new commit.

## Never commit

- `local/` (specs, plans, browser profiles) or `.superpowers/`.
- Env files (`.env`, `.env.*`), except the `*.example` templates. No secret value in any tracked file.
- The rewrite of `apps/api/generated/i18n.generated.ts` that running the API produces. Restore it: `git checkout apps/api/generated/i18n.generated.ts`.
- A dependency change inside a feature commit. `package.json` and `package-lock.json` change together, in their own `build(deps)` commit (`development-workflow` rule, Environment).
- Security details. A commit message never describes a vulnerability or how to exploit it; the repository is public. Report such findings to the maintainer privately.

## No AI attribution

Write the message as the developer. Do NOT include:

- a `Co-Authored-By` trailer
- a "Generated with Claude Code" footer
- any mention of Claude, Anthropic or an AI assistant
