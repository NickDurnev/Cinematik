---
# Path-scoped rule. Claude Code loads it only when a file matching `paths` is
# read or edited. Mechanism: https://code.claude.com/docs/en/memory#path-specific-rules
paths:
  - "apps/api/**"
---

# API modules

Applies to `apps/api`. Read [docs/architecture.md](../../../docs/architecture.md) (module map, request path) and [docs/api-contract.md](../../../docs/api-contract.md) first.

## Layout

The smallest complete module is `apps/api/src/reviews/`. Copy its shape; `apps/api/src/pairs/` adds a socket gateway.

| File | Holds |
| --- | --- |
| `<name>.module.ts` | imports `AuthModule` and `DatabaseModule`; controllers; providers; exports the repository |
| `<name>.controller.ts` | routes, guards, Swagger decorators; calls the service only |
| `<name>.service.ts` | business rules; throws Nest HTTP exceptions |
| `<name>.repository.ts` | Drizzle queries only (see the `api/database` rule) |
| `<name>.docs.ts` | Swagger body and response options (`CreateReviewApiBody`, ...) |
| `schema.ts` | Drizzle tables and row types |
| `dto/*.dto.ts` + `dto/index.ts` | one DTO file per request shape, re-exported from the barrel |
| `*.spec.ts` | unit tests next to the file they test |

- Swagger options live in `<name>.docs.ts` at the module root, not in a `docs/` folder.
- Register a new module in `apps/api/src/app.module.ts`.
- Import across modules with the `@/` alias (`@/auth/schema`); import inside the module with `./`. Biome sorts the import groups on commit.
- Export style differs by file: reviews, movies, profile and most of auth use `export default class`; `pairs/`, `common/` and the auth service, controller and JWT strategy use named exports. Match the file you edit.

## Controllers

- Protect a route with `@UseGuards(AuthGuard())` (`@nestjs/passport`) and add `@ApiBearerAuth()`. A public route that changes its answer for a signed-in user uses `OptionalAuthGuard` (`apps/api/src/auth/optional-auth-guard.ts`).
- Get the user with `@GetUser() user: User` (`apps/api/src/auth/get-user.decorator.ts`). Never read the user id from the body or the query.
- Return `buildResponse({ data, code, message, meta })` from `@/utils/response/response-wrapper`, with `ResponseCode` from `@/types`. The interceptors wrap any other return value in the same envelope ([api-contract.md › Conventions](../../../docs/api-contract.md#conventions)).
- Translate user-facing messages: `this.i18n.t("content.reviewCreated", { lang: I18nContext.current().lang })`.
- Every route gets `@ApiTags` on the class, `@ApiOperation` and `@ApiResponse` (options from `<name>.docs.ts`).
- Keep logic out of the controller. One `this.<name>Service.<method>()` call per route.

## DTOs and validation

- The global `ValidationPipe` (`apps/api/src/main.ts`) runs without `transform` or `whitelist`. Query and path values arrive as strings: declare them as strings and parse in the service or repository, as `GetReviewsDto.page` does.
- Put `class-validator` decorators and `@ApiProperty` on every field.
- Reuse `IsName`, `IsEmail` and `IsPassword` from `apps/api/src/common/decorators/dto.decorators.ts`. `IsPassword` and the web `passwordSchema` (`apps/web/src/services/user/schemas.ts`) must accept the same passwords: change both or neither.
- A DTO or response shape that the web app reads is part of the API↔web contract. Update the matching type in `apps/web/src/types/` in the same change.

## Services

- Throw `NotFoundException`, `BadRequestException`, `ForbiddenException` and the other Nest exceptions from the service; the exception filter shapes the response. Pattern: `apps/api/src/pairs/pairs.service.ts`.
- In the pairs module, the service writes first, then calls a `notify*` method of `PairsGateway`. Never emit a socket event from a controller or a repository. Adding or changing an event: use the `socket-event` skill and update [docs/socket-contract.md](../../../docs/socket-contract.md).
- Scheduled jobs use `@nestjs/schedule` (`ScheduleModule` is loaded in `app.module.ts`). Examples: the `@Cron` jobs in `apps/api/src/pairs/pairs.service.ts` and `apps/api/src/common/services/token.service.ts`.

## Config

- Read settings through `ConfigService`. A new variable needs three changes: the zod schema in `apps/api/src/config.schema.ts`, a safe value in `apps/api/.env.stage.local.example`, and a line in [docs/local-dev.md](../../../docs/local-dev.md) when a developer must set it.
- Never put a real secret in the example file or any tracked file.

## API i18n

- Messages are in `apps/api/src/i18n/en/*.json` and `apps/api/src/i18n/ua/*.json`. Add each key to both languages.
- Starting the API rewrites `apps/api/generated/i18n.generated.ts`. Restore it with `git checkout apps/api/generated/i18n.generated.ts` before you commit.
- The API reads messages from `dist/i18n`, which `nest start` fills from `src/i18n` (`apps/api/nest-cli.json`). If a new key does not appear, restart `make api`.

## After a REST change

1. Update the route table in [docs/api-contract.md](../../../docs/api-contract.md).
2. Run `make openapi` with the API running, and commit `docs/openapi.json`.
3. Add or update the unit tests (`api/testing` rule).
