# Pull request conventions

- The base branch is `dev`. Branch from `origin/dev` as `type/short-name` (for example `feat/pair-history`).
- After you change the base branch of a PR, close and reopen the PR so CI runs against the new base. A base change alone does not start a new run.
- One PR per change set; API and web changes for one feature go in the same PR.
- Run `make ci` and get it green before you open the PR. For a change under `apps/web`, also run `make doctor`.
- Write the title as a Conventional Commit header (`commit-conventions` rule).
- Write the title and body as the developer. Keep them short and reviewer-oriented; follow the style of recent PRs.
- The repository has a PR template (`.github/pull_request_template.md`). The body contains:
  - **What and why**: the change and the problem it solves.
  - **How it was verified**: `make ci` (and `make doctor` for web changes, `make e2e` for a change to the pair flow), the tests you added, and the `run-local` result (what you did as Alice and Bob, what you saw). If you could not verify in the app, say so.
  - **Contract changes**: REST routes, socket events or tables that changed, and the docs you updated.
  - **Deferred findings**: review findings you did not fix, and the GitHub issues you opened for faults outside the scope.
- Link related issues. Do not paste env values, tokens or logs that contain them.
- Never describe a security weakness in a PR title, body, comment or issue: the repository is public. Report it to the maintainer privately.
- Use the GitHub MCP (`mcp__plugin_github_github__*`) for PRs; fall back to `gh` if it is not available. Git stays on the CLI.
- Do not merge. The maintainer reviews and merges.

## No AI attribution

Do NOT include any AI or assistant attribution, such as:

- "Created by Claude" or "Generated with Claude Code"
- "Generated with ..." footers
- "Co-Authored-By: Claude ..." trailers
- any other reference to Claude, Anthropic or an AI assistant
