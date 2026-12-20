---
name: add-api-module
description: Use when adding a new NestJS module (a new resource with its own routes or table) to `apps/api` ("new API module", "add an endpoint group", "create module").
---

# Add an API module

Conventions are in the `api/modules`, `api/database` and `api/testing` rules (they load when you open a file in `apps/api`). This skill is the order of work. Copy the shape of `apps/api/src/reviews/`, the smallest complete module. `apps/api/src/pairs/` adds a socket gateway.

## Preconditions

- Read [docs/architecture.md](../../../docs/architecture.md) (module map) and [docs/api-contract.md](../../../docs/api-contract.md).
- Check that no module already owns this resource: `ls apps/api/src` and the module map. Extend an existing module when the routes belong to it.
- Write down the routes (method, path, auth, body, response) and the tables before you write code. A new module is a feature: use the superpowers flow from the `development-workflow` rule.

## Steps

`<name>` is the module folder in lower case (for example `watchlists`).

1. **Schema** (only if the module owns a table): `apps/api/src/<name>/schema.ts`, in the style of `apps/api/src/reviews/schema.ts`. Then run the `db-migration` skill.
2. **DTOs:** one file per request shape in `apps/api/src/<name>/dto/`, re-exported from `dto/index.ts`. `class-validator` decorators and `@ApiProperty` on every field. Query and path values are strings.
3. **Repository:** `<name>.repository.ts`, Drizzle query builder only, connection injected as in `apps/api/src/reviews/reviews.repository.ts`.
4. **Service:** `<name>.service.ts`, the business rules; throws Nest exceptions with translated messages.
5. **Swagger options:** `<name>.docs.ts` at the module root (pattern: `apps/api/src/reviews/reviews.docs.ts`).
6. **Controller:** `<name>.controller.ts`. `@ApiTags` on the class; `@UseGuards(AuthGuard())` and `@ApiBearerAuth()` on protected routes; the user from `@GetUser()`; one service call per route; return `buildResponse(...)`.
7. **Module:** `<name>.module.ts` imports `AuthModule` and `DatabaseModule`, declares the controller, provides the service and repository, exports the repository. Match the export style of `reviews.module.ts`.
8. **Register** the module in the `imports` of `apps/api/src/app.module.ts`.
9. **Messages:** add each new i18n key to both `apps/api/src/i18n/en/*.json` and `apps/api/src/i18n/ua/*.json`.
10. **Tests:** `<name>.controller.spec.ts`, `<name>.service.spec.ts`, and `<name>.repository.spec.ts` in `apps/api/test/unit/<name>/`, using the patterns in the `api/testing` rule. Cover the error paths.
11. **Checks:** `npm test -w cinematik-api -- <name>`, `npm run typecheck -w cinematik-api`, `npx biome check --write <changed files>`.
12. **Contract:** start the API (`make api`), check the routes in Swagger at `http://localhost:8080/api`, run `make openapi`, add the routes to the table in `docs/api-contract.md`. If the web app calls them, add the types in `apps/web/src/types/` in the same PR. Restore `apps/api/generated/i18n.generated.ts` after the API ran.

## Done

- `make ci` passes; the new specs run in `npm test`.
- The routes appear in `docs/openapi.json` and in `docs/api-contract.md`.
- Every protected route has a guard; no route reads a user id from the body or query.
- `sync-docs` ran (the module map in `docs/architecture.md`, and `docs/data-model.md` for a new table).

## Never

- Put Swagger options in a `docs/` folder inside the module, or use guards that do not exist here (`JwtAuthGuard`, `RolesGuard`, `@CurrentUser()`): use `AuthGuard()` and `@GetUser()`.
- Run `drizzle-kit push` or point anything at a non-local database.
