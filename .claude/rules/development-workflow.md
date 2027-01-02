# Development workflow

How to take any change in Cinematik from request to PR. The skills named here (`run-local`, `socket-event`, `add-api-module`, `add-web-component`, `db-migration`, `sync-docs`, `pr-review`) and the agent `contract-reviewer` live in `.claude/skills/` and `.claude/agents/`.

## Before you start

- **Read the context.** Start at [docs/README.md](../../docs/README.md): read docs 1–3 of its reading order, then the docs its "By task" table names for your change. Read the `architecture` rule.
- **Size the change.**
  - Small fix or tweak in one app: a short TODO list, then build.
  - New feature, new route, new socket event, new table, or a change across both apps: superpowers flow, `brainstorming` → `writing-plans` → `subagent-driven-development`. Specs and plans go in `local/specs/` and `local/plans/` (gitignored). Never commit them.
- **Pick the skill.** New API module: `add-api-module`. New web component: `add-web-component`. Socket event: `socket-event`. Table or column: `db-migration`.
- **Decide deliberately.** When more than one approach works, state the options and pick one before you write code.
- **Do not overengineer.** Search for an existing helper, hook or component before you add one. Match the surrounding code. Change only what the task needs: no drive-by reformatting or renaming.
- **Faults.** Use `superpowers:systematic-debugging`. Find the root cause before you change code; read [docs/known-traps.md](../../docs/known-traps.md) first. If your fix for a small fault grows past about 20 lines, you have probably not found the cause yet.

## Environment

- Node 22.14.0 (`.nvmrc`). Set up once with `make setup`; run the stack with `make dev`. Details: [docs/local-dev.md](../../docs/local-dev.md).
- **Stages `local` and `test` only.** Never pass `STAGE=dev` or `STAGE=prod`, never run the API scripts `start` or `start:prod`, never bypass `scripts/assert-local-db.sh`.
- **Never print env files** other than `*.example`. Do not `cat`, `grep` or echo `apps/api/.env.stage.*` or `apps/web/.env*` (the `*.example` templates are the exception: you may read them); copy a value with a tool that does not show it.
- **Dependencies.** Install with `npm ci`. Add a package only when the task needs it:
  - `npm install <pkg> -w cinematik-api` or `-w cinematik-web` (`-D` for a dev dependency). Say why in the PR. A repo-wide dev tool goes to the root with `npm install -D <pkg>` (no `-w`). A new workspace lives under `apps/*` or `packages/*` (the root `workspaces` globs) and gets its packages with `-w <its name>`.
  - Never edit the dependency fields (`dependencies`, `devDependencies`, `overrides`) by hand; scripts and config in `package.json` are edited normally. The one exception is a root `overrides` entry: write it by hand only to make a package that must exist once resolve to one copy, give the reason in the PR, then run `npm install`.
  - Commit `package.json` and `package-lock.json` together, in a `build(deps)` commit separate from the feature.
  - Never use `--force` or `--legacy-peer-deps`. If npm reports a peer conflict, stop and ask.
  - `make ci` runs the single-copy check (`scripts/check-single-copy.sh`). Fix a failure; never bypass it.
  - Version updates come from Dependabot. Do not run `npm update` as a side effect of a task. What `.github/dependabot.yml` holds is not updated as part of a task: the listed majors, the minors of the listed `0.x` packages, all updates of `@biomejs/biome`, `react-doctor`, `socket.io`, `socket.io-client` and `dotenv`, and the `millionco/react-doctor` action. No new major without the maintainer's decision.
- Run API commands from `apps/api`, through `npm run <script> -w cinematik-api`, or through `make`: the env file path is relative to `apps/api`.
- In a sandboxed shell, `next build`, the dev servers and Chrome need the sandbox disabled.

## While you build

1. **API first.** The API is the authority. Build the route, rule or event in `apps/api`, with unit tests, then the web side in `apps/web`.
2. **Contract in the same change.** A REST or socket payload change updates the API, the web types in `apps/web/src/types/` and the docs together (`architecture` rule, invariants 3 and 4).
3. **Parallel work** on the two apps (for example with subagents) starts only after the contract (routes, events, payloads) is written down in the plan.
4. App conventions load from `.claude/rules/api/` and `.claude/rules/web/` when you touch files in that app.

## After you finish

Never skip a step. Never commit with a failing check.

1. **Checks.** `make ci` must pass: lint (`npx biome ci .`), the script tests, typecheck, build, API unit tests, API integration tests (`make test-integration`, needs Docker). While you work, run the narrower commands in [docs/local-dev.md › Tests and checks](../../docs/local-dev.md#tests-and-checks).
2. **Lint.** Lint is part of `make ci`. To fix a finding, run `npx biome check --write <changed files>` on the files you changed only. Never run `--write` on files you did not change. For a change under `apps/web`, also run `make doctor` and fix new react-doctor errors before the PR.
3. **Generated files.** Restore `apps/api/generated/i18n.generated.ts` (`git checkout apps/api/generated/i18n.generated.ts`) if running the API rewrote it.
4. **Browser suite.** For any change to the pair flow between two users (REST, socket events or the pair screens), to the library, the reviews page, the profile form or the session handling of the web API client (`apps/web/src/libs/axios.ts`, `AuthProvider`), run `make e2e` after `make ci`, never at the same time (one test database). Add or change a scenario in `e2e/` ([e2e rule](e2e.md)).
5. **Verify in the app.** For any user-visible, REST or socket change, run the `run-local` skill: `make dev`, two browser windows, Alice and Bob. State what you did and what you saw. If you could not verify, say so in the PR.
6. **Docs.** Run `sync-docs`: update `docs/` for anything the change made untrue. After a REST change, run `make openapi`. Docs describe how the product works now; they never list bugs or link issues.
7. **Faults outside the scope.** Do not fix them in this change. Open a GitHub issue in `NickDurnev/Cinematik` with the steps to reproduce. Anything security-relevant goes to the maintainer privately, never into a public issue, doc, commit message or PR.

## Pre-PR review (mandatory)

1. Get the full diff: `git diff origin/dev...HEAD` plus uncommitted files.
2. Self-review it against the `architecture` rule, the app rules and the PR content list in `pr-conventions`. Fix every finding.
3. If the diff touches the API↔web seam (REST DTOs or responses, socket events, enums mirrored in `apps/web/src/types/`), dispatch `contract-reviewer` with only the target (branch name or "uncommitted"). Do not pass your summary. Fix or answer every finding; list deferred ones in the PR.
4. Re-run `make ci` after the fixes.

## Commit and PR

- Commits: `commit-conventions` rule. PRs: `pr-conventions` rule.
- CI runs the same checks as `make ci`, plus the browser suite (`make e2e`) in the `e2e` job. Never ask for a merge with a red `checks`: read the log of the failing job and fix the cause. Never weaken a check to get green.
- One PR to `dev`. The agent never merges, never pushes to `dev` or `main`, never force-pushes a PR branch.
- To review someone else's PR, use `pr-review`.

## Never

- Use stage `dev` or `prod`, or point any command at a database that is not local.
- Print or commit env files or secrets.
- Add a dependency the task does not need, update a dependency as a side effect of a task, or edit the dependency fields of a `package.json` by hand (a root `overrides` entry is the one exception, see Environment).
- Commit `local/`, `.superpowers/`, specs or plans.
- Describe a fault in `docs/`, or a security weakness anywhere public.
- Merge a PR.
