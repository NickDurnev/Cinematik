# Landing Page Redesign — Design Spec

**Date:** 2026-08-09
**Status:** Approved (direction), pending implementation plan
**Reference concept:** [slush.app](https://slush.app) — dark, cinematic, scroll-driven motion
**Interactive mockup:** https://claude.ai/code/artifact/6958b4ac-9c55-4afc-ab38-99e1c35358eb

---

## 1. Goal

Replace the current landing page (`src/app/(landing)/page.tsx` → `Hero` + `Companies` + `LandingSections`) with a modern, motion-rich, slush-style experience that tells the Cinematik story: **two people swipe the same deck and match on what to watch tonight.**

The redesign is **dark-primary** but stays theme-adaptive (light/dark via the existing app theme), uses the real brand system (tokens, `Technovier`/`Muller`, the Cinematik logo, the app's `ThemeSwitcher`), and runs real scroll animations built on libraries already in the project.

### Non-goals
- No responsive multi-device (phone/laptop/desktop) showcase section — explicitly dropped.
- No backend/data changes. This is presentational.
- Real app screenshots inside device mockups are **staged for later** (placeholder app-styled screens ship first).

---

## 2. Existing system to honor

- **Tokens:** `src/app/globals.css` — `--primary`, `--link-color`, `--gold`/`--rating-star`, `--surface`, `--hairline`, `--radius-*`, `--shadow-*`, `--mesh-a/b`, per-theme in `:root` and `.dark`. The redesign uses these; it does **not** introduce a parallel color system.
- **Fonts:** `--font-technovier` (uppercase display, wide tracking), `--font-muller` (body). Loaded from `src/fonts/`.
- **Theme:** `next-themes` (`.dark` class), toggled by `src/components/common/ThemeSwitcher.tsx` (44×44 icon button, `--radius-md`, MUI `DarkModeIcon`/`LightModeIcon`, primary-tint hover). **Reuse this component as-is.**
- **Logo:** `public/icons/Logo.svg` (already used in `LandingBar`).
- **Layout shell:** `src/app/(landing)/layout.tsx` renders `LandingBar` + `Footer` around `<main>`. The redesign keeps this shell; `LandingBar`/`Footer` get light updates (see §5).
- **Libraries already installed** — no new deps required:
  - `framer-motion` ^12 — reveals, pinned scroll, hero deck, count-ups.
  - `react-intersection-observer` ^9 — in-view triggers.
  - `swiper` ^11 — available if a carousel is wanted (not required by this design).
- **i18n:** `next-intl`. Landing copy currently mixes translated keys (`landing.home.*`) and hardcoded English (`LandingSections`). See §6.

---

## 3. Page structure (top → bottom)

All sections live on the `(landing)` index route. `Reviews` remains a **separate page** (`/reviews`, already exists).

1. **Nav (`LandingBar`)** — fixed, glass blur, border appears on scroll. Left: Cinematik logo. Center/right: `How it works` (#how), `Features` (#features), `Reviews` (→ `/reviews`), `ThemeSwitcher`, `Get started` (→ `/sign-up`) or user bar when logged in. Mobile: hamburger menu.
2. **Hero** — the thesis. Left: display headline "Stop scrolling. Start watching." + subcopy + CTAs (`Create free account` → `/sign-up`, `See how it works` → #how) + social-proof row. Right: **animated swipe deck** — a stack of poster cards that auto-swipe (like/nope stamps) and periodically pop the gold "It's a match!" burst. Ambient parallax mesh blobs behind.
3. **Marquee** — infinite horizontal strip of genre/mood words (film-reel feel).
4. **How it works (`#how`)** — **pinned scroll section**. A phone device mockup stays sticky while three steps scroll past; the phone screen morphs Invite → Swipe → Match and the active step card highlights in sync.
5. **Features (`#features`)** — 3-card grid (Swipe in sync / One shared library / Every screen), staggered reveal on scroll, hover lift. Copy reused from current `LandingSections`.
6. **Stats band** — 3 count-up figures (animate on in-view), periwinkle→gold gradient numerals.
7. **Testimonials (`#loved`)** — 3 quote cards, staggered reveal. Copy reused from current `LandingSections` (or pulled from real reviews later).
8. **Studios strip** — the `Companies` logos, muted, understated (retains the existing `public/icons/*.svg` studio marks).
9. **CTA band** — gradient (periwinkle→gold) panel, "Your next movie night is one swipe away", `Get started free` → `/sign-up`.
10. **Footer** — existing `Footer`, lightly restyled to match.

---

## 4. Component breakdown

New/updated components under `src/app/(landing)/components/`. Each is a focused, independently-understandable unit; motion primitives are shared.

| Component | Responsibility | Client? |
|---|---|---|
| `Hero.tsx` (rewrite) | Layout + copy + mounts `SwipeDeck` and mesh background | server shell, client deck |
| `SwipeDeck.tsx` (new) | Auto-playing poster-card stack + match burst; `framer-motion` | client |
| `PosterCard.tsx` (new) | Single poster (image/gradient, title, genre, rating). Reused by deck + phone match screen | client/pure |
| `Marquee.tsx` (new) | Seamless looping word strip; CSS keyframes, pausable | client |
| `HowItWorks.tsx` (new) | Pinned sticky scene; scroll progress → active step + phone screen | client |
| `PhoneMock.tsx` (new) | Device frame + swappable screens (Invite / Swipe / Match). Screens are placeholder UI now, real screenshots later | client |
| `Features.tsx` (new, from `LandingSections`) | Feature grid + reveal | client |
| `Stats.tsx` (new) | Count-up figures on in-view | client |
| `Testimonials.tsx` (new, from `LandingSections`) | Quote cards + reveal | client |
| `Companies.tsx` (restyle) | Studios strip | client |
| `CtaBand.tsx` (new, from `LandingSections`) | Final CTA | server |
| `Reveal.tsx` (new) | Shared wrapper: fade/translate-in on in-view via `react-intersection-observer` + `framer-motion`, honors reduced motion. Used by all sections. | client |

`LandingSections.tsx` is decomposed into `Features` / `Testimonials` / `CtaBand` and removed. `page.tsx` composes the new section list.

---

## 5. Motion approach

- **Library:** `framer-motion` for orchestrated motion; `react-intersection-observer` (or framer's `whileInView`) for triggers.
- **`Reveal` primitive:** initial `{opacity:0, y:34}` → `whileInView {opacity:1, y:0}`, `viewport={{ once:true, amount:0.2 }}`, staggered via index-based delay.
- **Hero deck:** `AnimatePresence` over a card queue; top card animates off (x + rotate) on a timer, cycling like/nope, firing the match burst on match beats.
- **Pinned How-it-works:** sticky container (`position: sticky`) with three full-height step blocks; `useScroll`/in-view maps scroll position to active step index → drives phone screen crossfade + step highlight.
- **Stats:** `useInView` → animate number 0→target with `animate()`/rAF.
- **Parallax:** hero mesh blobs translate with `useScroll` + `useTransform` (small factor), disabled under reduced motion.
- **Nav:** border/background intensifies past a scroll threshold.
- **Accessibility:** all of the above gated by `prefers-reduced-motion` — reveals resolve to final state, deck becomes a static stack, parallax off.

---

## 6. Copy & i18n

- Reuse existing marketing copy from `LandingSections.tsx` (features + testimonials) and `landing.home.*` keys already in `next-intl`.
- The current `LandingSections` copy is **hardcoded English** with a note to move it into `next-intl` before a UA launch. This redesign will **keep new marketing strings in `next-intl` (`landing.*`)** from the start rather than hardcoding, matching the note's intent. (Exact key layout decided in the implementation plan.)

---

## 7. Navigation & routing

- `How it works` / `Features` → in-page anchors (`#how`, `#features`) with `scroll-margin-top` to clear the fixed nav.
- `Reviews` → `/reviews` (existing route).
- `Get started` / hero + CTA buttons → `/sign-up`; `Login` → `/login`; logged-in state shows `UserBar` and `Go to app` → `/app/home` (preserve current `AppLink` behavior).
- Mobile hamburger menu in `LandingBar` must open/close and route correctly.

---

## 8. Assets — ship now vs. later

**Now (self-contained):**
- Real Cinematik logo, real `ThemeSwitcher`, real studio logos.
- Poster cards: TMDB poster images via the existing services layer where a real list is easy; otherwise brand-gradient placeholder posters.
- Phone screens: app-styled placeholder UI (top bar with logo + partner avatars, swipe card, match screen).

**Later (follow-up):**
- Real app screenshots dropped into `PhoneMock` screens.
- Optional: real testimonials sourced from the reviews data instead of static copy.

---

## 9. Success criteria

- Landing renders dark by default, toggles to light via the existing `ThemeSwitcher`, both themes legible and on-brand.
- Hero swipe deck auto-plays and reaches a visible "match" state.
- How-it-works phone pins and morphs through 3 steps on scroll.
- Reveals, stats count-up, marquee, and parallax all run; everything degrades gracefully under `prefers-reduced-motion`.
- All nav links and CTAs route/scroll correctly on desktop and mobile.
- No new dependencies; uses existing tokens, fonts, and libraries.
- `biome` lint/format clean; builds with `next build`.
