---
name: add-web-component
description: Use when adding a new React component to `apps/web` ("new component", "create component", "add a card/modal/form to the web app").
---

# Add a web component

Conventions are in the `web/structure`, `web/components`, `web/data`, `web/forms` and `web/i18n` rules (they load when you open a file in `apps/web`). This skill is the order of work.

## Preconditions

- Read [docs/web-structure.md](../../../docs/web-structure.md).
- Search for an existing component first: `apps/web/src/components/common/` (barrel `@/components/common`), and the feature folders under `apps/web/src/components/app/`. Extend one when it fits.
- Pick the folder from the "Where things go" table in the `web/structure` rule: `components/common/` (shared), `components/app/<feature>/` (signed-in app), `app/<group>/components/` (one route group).

## Steps

1. **Types:** reuse or add the type in `apps/web/src/types/<domain>.ts`. A type that mirrors an API DTO must match the API.
2. **Data:** if the component reads server data, use or add a React Query hook in `apps/web/src/services/<domain>/query-hooks.ts`, with the HTTP call in `service.ts` next to it. Never call axios or `fetch` from the component.
3. **Messages:** add every user-visible string to both `apps/web/src/i18n/locales/en.json` and `apps/web/src/i18n/locales/ua.json`, at the same path. Check: `jq '.<namespace>.<key>' apps/web/src/i18n/locales/ua.json` does not print `null`.
4. **Component:** `<ComponentName>.tsx` in PascalCase. A named arrow export, props typed next to it, `"use client"` only if it uses hooks, state, handlers or browser APIs. Use the common components, Tailwind tokens for colour and layout, `sx` only for MUI internals, `useTranslations("<namespace>")` for text.
5. **Form:** if it is a form, follow the `web/forms` rule (TanStack Form, zod schema in `services/<domain>/schemas.ts`).
6. **Export:** add `export * from "./<ComponentName>";` to the folder's `index.ts`.
7. **Checks:** `npx biome check --write <changed files>`, then `npm run typecheck -w cinematik-web`.

## Done

- The component renders in both themes (light and dark) and both locales (`en`, `ua`) without hard-coded text or colours.
- Typecheck and Biome pass on the changed files; `make ci` passes before the PR.
- `run-local`: open the page that uses the component as Alice and record what you saw. `apps/web` has no test runner yet.

## Never

- Add a package the component does not need, an Emotion `styled()` component, CSS modules or SCSS.
- Use the Tailwind `dark:` variant (see the `web/components` rule).
