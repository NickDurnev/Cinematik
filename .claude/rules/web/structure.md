---
paths:
  - "apps/web/**"
---

# Web structure

Applies to `apps/web`. Routes, providers, services, stores and theming are mapped in [docs/web-structure.md](../../../docs/web-structure.md). Read it before you add a page or a folder.

## Where things go

| New thing | Location | Example |
| --- | --- | --- |
| Page | `apps/web/src/app/<group>/<route>/page.tsx` | `apps/web/src/app/app/pairs/page.tsx` |
| Component used by one route group | `apps/web/src/app/<group>/components/` + its `index.ts` | `apps/web/src/app/(auth)/components/` |
| Feature component of the signed-in app | `apps/web/src/components/app/<feature>/` | `apps/web/src/components/app/pairs/` |
| Shared UI component | `apps/web/src/components/common/` | `apps/web/src/components/common/Modal.tsx` |
| Landing component | `apps/web/src/components/landing/` or `apps/web/src/app/(landing)/components/` | |
| Hook | `apps/web/src/hooks/use<Name>.ts` | `apps/web/src/hooks/usePresence.ts` |
| HTTP calls and query hooks | `apps/web/src/services/<domain>/service.ts`, `query-hooks.ts` | `apps/web/src/services/pairs/` |
| Form schema | `apps/web/src/services/<domain>/schemas.ts` | `apps/web/src/services/user/schemas.ts` |
| Types and enums | `apps/web/src/types/<domain>.ts` | `apps/web/src/types/pairs.ts` |
| Helpers | `apps/web/src/utils/` (pure) or `apps/web/src/libs/` (clients, providers) | |

- Import with the `@/` alias (`@/components/common`), never with long `../../` paths across folders.
- File names: components `PascalCase.tsx`, hooks `useCamelCase.ts`, other modules lower case.
- Interfaces for domain data carry an `I` prefix (`IReview`, `IUser`); follow the file you edit.

## Server and client components

- `apps/web/src/app/layout.tsx` is a server component; `apps/web/src/app/app/layout.tsx` and most pages under `/app` are client components.
- Add `"use client"` to a file that uses hooks, state, event handlers, browser APIs, React Query, Zustand or the socket. Leave it out of files that need none of these.
- The browser talks to the API directly through axios; there are no Next.js API routes or server actions for app data. Do not add any without a spec.

## Routing traps

- The route guard is `apps/web/src/proxy.ts` and must export `proxy` (Next.js 16). A `middleware.ts` file is ignored.
- Locale is a cookie, not a URL segment. Do not add `[locale]` routes.
- `NEXT_PUBLIC_*` values are inlined when the dev server compiles. Restart `make web` after you change `apps/web/.env.local`.

## Checks

- `npm run typecheck -w cinematik-web` and `npm run build -w cinematik-web`; `make ci` runs both for every workspace.
- `npm run lint -w cinematik-web` reports Biome lint findings. Fix the findings in the lines you changed; leave the rest of the file as it is.
