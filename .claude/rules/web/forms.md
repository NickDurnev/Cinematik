---
paths:
  - "apps/web/**"
---

# Web forms

Applies to `apps/web`. Forms use TanStack Form with zod schemas. Examples: `apps/web/src/app/(auth)/components/LoginForm.tsx`, `apps/web/src/components/landing/AddReviewForm.tsx`, `apps/web/src/app/app/profile/page.tsx`.

## Pattern

- Use `useForm` from `@tanstack/react-form` for any form with validation. A single search field can stay a plain controlled input (`apps/web/src/components/app/SearchInput.tsx`).
- Pass the zod schema straight to `validators` (`validators: { onChange: schema, onBlur: schema }`). TanStack Form reads zod schemas natively; `@tanstack/zod-form-adapter` is installed but not used. Do not add it.
- Put the schema in `apps/web/src/services/<domain>/schemas.ts` and export its type next to it: `export type ILoginFormSchema = z.infer<typeof loginFormSchema>`.
- zod is version 3: use the v3 API (`required_error`, `.refine`), as in `apps/web/src/services/user/schemas.ts`.
- Render each field with `form.Field` and the common `Input` or `Select`. Show errors with `error={field.state.meta.errors.length > 0}` and `helperText={field.state.meta.errors[0]?.message}`.
- Submit with `onSubmit={e => { e.preventDefault(); form.handleSubmit(); }}` on the `<form>`. The form's `onSubmit` calls a mutation from `query-hooks.ts` or a callback prop; it never calls axios directly.
- Disable the submit button while the mutation is pending, and show the result with a toast.

## Contract with the API

- The API validates again with `class-validator`. Keep the two in step: lengths, patterns and required fields in the zod schema must match the API DTO.
- `passwordSchema` in `apps/web/src/services/user/schemas.ts` must accept exactly the passwords that `IsPassword` in `apps/api/src/common/decorators/dto.decorators.ts` accepts. The seeded users' password depends on both.
- The auth forms keep their values across the login, sign-up and reset pages in `useFormsDataStore` (`apps/web/src/hooks/stores.ts`). A new auth form field goes into that store too.
