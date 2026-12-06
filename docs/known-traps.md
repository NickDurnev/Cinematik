# Known traps

Things in this repo that surprise a developer or an agent. Each entry says what you see, why, and what to do. Product faults are not listed here; they are tracked as GitHub issues.

## Environment and stages

**Env files resolve relative to `apps/api`.** `ConfigModule` (`apps/api/src/app.module.ts`), `drizzle.config.ts` and `apps/api/scripts/seed-local.ts` load `.env.stage.${STAGE}` from the current directory. Run API commands from `apps/api`, or through `npm run … -w cinematik-api` or `make`, which set that directory. From the repo root the file is not found and config validation fails.

**The shell environment wins over the env file.** Neither Nest's config loader nor `dotenv` overwrites a variable that is already set. A `DB_HOST` or `STAGE` exported in your shell changes what the API uses. `scripts/assert-local-db.sh` refuses a non-local `DB_HOST` from the shell for this reason. Unset such variables before you run `make`.

**`STAGE` defaults to `local`.** `start` and `start:prod` set `prod`. The `test`, `test:integration` and `test:integration:watch` scripts set `test`. All other scripts default to `local`, including `test:watch`, `test:cov`, `test:debug` and `test:e2e`. Never pass `dev` or `prod` ([local-dev.md](local-dev.md#stages)).

**`PORT` must be in the env file.** `apps/api/src/main.ts` reads `process.env.PORT` directly. The default `8080` in `apps/api/src/config.schema.ts` applies only to `ConfigService`, not to `app.listen`.

**`make dev` does not migrate.** After a new migration or a fresh volume, run `make db-migrate` (or `make setup`) first.

**The web app loads two env files.** Next.js reads `apps/web/.env` and `apps/web/.env.local`; for the same key `.env.local` wins. `NEXT_PUBLIC_*` values are inlined when the dev server compiles, so restart `make web` after a change.

## Dependencies

**The lockfile is frozen.** `package-lock.json` was merged from the two old repositories so that each package kept its version; the API tree sits in `apps/api/node_modules`. Do not run `npm install <package>`, `npm update` or `npm dedupe`: npm would move part of the API tree to the root and split packages that must stay together (for example `@nestjs/common` and `class-validator`). `npm ci` is safe. No new packages until the planned dependency refresh.

## Generated and copied files

**Running the API rewrites `apps/api/generated/i18n.generated.ts`.** nestjs-i18n writes the translation key types there on start (`typesOutputPath` in `apps/api/src/app.module.ts`). The file is tracked. Restore it with `git checkout apps/api/generated/i18n.generated.ts`; never commit the rewrite. When tests write the same file one level higher, it lands in `apps/generated/`, which is gitignored.

**Translations are read from `dist/i18n`.** The API loads messages from `apps/api/dist/i18n` (`loaderOptions.path`). `nest start` copies `src/i18n/**` there (assets in `apps/api/nest-cli.json`, with watch). A new translation file appears only after the copy.

**`docs/openapi.json` is generated.** Do not edit it by hand; run `make openapi` with the API running.

**`apps/api/drizzle/schema.ts` is not the schema.** It is an older introspection output. The schema is in `apps/api/src/*/schema.ts` ([data-model.md](data-model.md#migrations)). Migrations run in the order of `apps/api/drizzle/meta/_journal.json`, not by file name; do not rename or renumber them.

## API behaviour

**Two CORS settings.** HTTP CORS origins are configured in `apps/api/src/main.ts` (locally `http://localhost:3000` is allowed). Socket CORS uses `CLIENT_APP_BASE_URL`. The web app on another port fails REST calls even when the socket connects.

**The guard decides auth, not Swagger.** Whether a route needs a JWT is set by the guard in the controller, not by the Swagger lock icon ([api-contract.md](api-contract.md#conventions)).

**Read the HTTP status, not the `code` field.** To tell errors apart, use the HTTP status of the response.

## Web app behaviour

**The route guard file must be `src/proxy.ts`.** Next.js 16 renamed middleware to proxy. A `middleware.ts` file is ignored, and `apps/web/src/proxy.ts` must export `proxy`.

**One browser profile is one user.** The tokens are cookies on `localhost:3000`, shared by all tabs of a profile. For two users at once, use two browser profiles.

**The socket keeps its first token.** `useWebSocket` connects once per tab with the access token it reads at that moment; the server verifies the token in `handleConnection`. Reload the tab after you switch users.

## Checks and CI

**react-doctor compares with `origin/dev`.** `make doctor` runs `git fetch origin dev` first; without a fresh `origin/dev` the changed-files list is wrong.

**The react-doctor score may be unavailable.** The score comes from the react-doctor service. When the service does not answer, the gate prints a warning and passes the score check; the error gate still applies.

**CI skips jobs for unrelated changes.** The `api` and `web` jobs run only when their paths, or a shared path, changed. `checks` is the single status that summarises the run. It accepts a skipped `api`, `web` or `react-doctor`; a skipped `changes`, `lint` or `repo` fails it.

## Shell scripts and commits

**zsh modifiers after `$1`.** In zsh, `$1:path` applies the `:a` modifier (absolute path) instead of printing `:path`. Write `"${1}:path"` in zsh scripts and commands.

**commitlint limits.** The header and every body and footer line must be 100 characters or fewer (`commitlint.config.js`). Use Conventional Commits types; scopes in use: `api`, `web`, `repo`, `deps`, `docs`. The hooks run on every commit; do not bypass them.
