---
paths:
  - "apps/web/**"
---

# Web components and styling

Applies to `apps/web`. Theming is described in [docs/web-structure.md › Theming and styling](../../../docs/web-structure.md#theming-and-styling).

## Components

- Check `apps/web/src/components/common/` before you use a raw MUI component or HTML element. Use `Button`, `Input`, `Select`, `Modal`, `Drawer`, `DropMenu`, `Avatar`, `Chip`, `Autocomplete`, `Show`, the skeletons and `Spinner` from the barrel `@/components/common`.
- Write function components as named arrow exports, `export const SwipeScreen = ({ ... }: Props) => { ... }`, and add each new component to its folder's `index.ts`.
- Type props with a `type Props` or `interface IProps` next to the component. No `any`.
- Put user-visible text in the message files (`web/i18n` rule), never as a literal in JSX.
- Icons: `@mui/icons-material`, or the custom icons in `apps/web/src/components/icons/`. SVG files import as React components (`@svgr/webpack`).
- Toasts: the helpers in `apps/web/src/components/common/Toast/` (`showAppNotificationToast`, `showMatchToast`, ...), not new `ToastContainer`s.
- Motion: `framer-motion`, with presets in `apps/web/src/utils/motion.ts` and `apps/web/src/utils/animations.ts`. `MotionConfig reducedMotion="user"` is set globally; do not override it.

## Styling

The code mixes MUI components with Tailwind CSS 4 classes. Follow this split:

- Layout, spacing, typography and colour: Tailwind classes in `className`. Merge conditional classes with `cn()` from `@/libs/tailwind-merge`.
- MUI internals that a class cannot reach: the `sx` prop, with colours as `var(--token)`. Pattern: `apps/web/src/components/common/Button.tsx`.
- No component uses `styled()` from Emotion, CSS modules or SCSS. Do not introduce them.
- Responsive prefixes are the custom breakpoints in `apps/web/src/app/globals.css`: `tablet:` (768px), `laptop:` (1024px), `laptopM:`, `laptopL:`, `desktop:`.

## Colours and dark mode

- Colours are CSS variables in `apps/web/src/app/globals.css`, defined twice: `:root` (light) and `.dark` (dark). The `@theme` block maps them to Tailwind colours: `text-foreground`, `text-muted-foreground`, `bg-primary`, `bg-secondary`, `text-destructive`, `bg-bg-input`, ...
- Use these tokens. Do not write hex or rgb values in components; the gradients in the landing art are the only exception.
- A new colour needs three edits in `globals.css`: the variable in `:root`, the same variable in `.dark`, and `--color-<name>: var(--<name>)` in `@theme`.
- The MUI theme `apps/web/src/utils/theme.ts` repeats the light palette in hex. If you change a palette colour in `:root`, change it there too.
- Dark mode is the `.dark` class that next-themes sets on `<html>`. Do not use the Tailwind `dark:` variant: here it follows `prefers-color-scheme` and ignores the in-app theme switch (see the comment above `.landing-shell` in `globals.css`). Style dark mode through the variables, or with a `.dark .your-class` rule in `globals.css`.

## Accessibility

- The Biome a11y rules in `biome.json` run on every commit (`useAltText`, valid ARIA props and roles, ...). Give images `alt` and icon-only buttons an `aria-label`.
- Keep interactive targets at least 44×44 px, as `Button` does for icon buttons.

## react-doctor

- react-doctor scans React code for correctness and performance problems. CI runs it on PRs to `dev`. Run `make doctor` for the files you changed; `make doctor-score` shows the score of the whole app.
- Biome owns the a11y rules that `apps/web/doctor.config.jsonc` lists under `ignore`; react-doctor skips them. An inline disable comment does not silence react-doctor: fix the cause.
