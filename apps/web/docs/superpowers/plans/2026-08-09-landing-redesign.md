# Landing Page Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Cinematik landing page with a dark-primary, slush-style, scroll-animated experience built on the existing brand system and already-installed libraries.

**Architecture:** Decompose the monolithic `LandingSections.tsx` into focused client components under `src/app/(landing)/components/`, composed by `page.tsx`. Motion (reveals, hero swipe deck, pinned How-it-works, parallax, count-ups) is built with `framer-motion` + `react-intersection-observer`, gated by `prefers-reduced-motion`. Styling reuses existing design tokens via the same Tailwind token classes already used in `LandingSections` (`bg-surface`, `border-hairline`, `text-foreground`, `text-muted-foreground`, `font-technovier`, `text-link`, `bg-bg-icon`, `text-rating-star`, plus arbitrary radius/shadow utilities pointing at the `--radius-lg` / `--shadow-lg` tokens).

**Tech Stack:** Next.js 16 (App Router, RSC), React 19, TypeScript, Tailwind CSS 4 + design tokens in `src/app/globals.css`, `framer-motion` ^12, `react-intersection-observer` ^9, `next-intl`, `next-themes`, MUI 7 (icons only here), Biome (lint/format).

## Global Constraints

- **No new dependencies.** Use only what is in `package.json` today (`framer-motion`, `react-intersection-observer`, `swiper`, MUI icons, `next-intl`, `next-themes`).
- **Reuse existing brand system verbatim:** tokens from `src/app/globals.css`; fonts `--font-technovier` (display, uppercase, tracking) and `--font-muller` (body); logo `public/icons/Logo.svg`; theme switcher `src/components/common/ThemeSwitcher.tsx` (do not reimplement).
- **Dark-primary but theme-adaptive:** design must read well in both `.dark` and light; never hardcode a single-theme color where a token exists.
- **Accessibility:** every animation must degrade under `prefers-reduced-motion: reduce` (reveals resolve to final state, deck becomes a static stack, parallax off). Keyboard focus states remain visible.
- **Marketing copy goes through `next-intl` (`landing.*`),** not hardcoded (fixes the existing `LandingSections` TODO).
- **Routing:** `Get started`/CTAs → `/sign-up`; `Login` → `/login`; logged-in → preserve `AppLink` (`/app/home`); `Reviews` nav → `/reviews`; `How it works`/`Features` → in-page anchors.
- **Verification per task (no test framework exists):** `npx biome lint <files>` and `npx biome format <files>` clean, `npm run build` succeeds, plus the stated browser check via `npm run dev` (use Playwright MCP where a behavioral check is called for).
- **Commit style:** conventional commits, one per task.

---

## File Structure

Created under `src/app/(landing)/components/` unless noted:

- `Reveal.tsx` — shared in-view fade/translate wrapper (client).
- `motion.ts` — shared motion constants + `useLandingReducedMotion` hook.
- `posters.ts` — placeholder poster data + `Poster` type.
- `PosterCard.tsx` — single poster card (presentational).
- `SwipeDeck.tsx` — hero auto-swiping deck + match burst (client).
- `Hero.tsx` — **rewrite** (copy + mesh + mounts `SwipeDeck`; keeps `AppLink`).
- `Marquee.tsx` — looping genre strip (client).
- `PhoneMock.tsx` — device frame + Invite/Swipe/Match screens (client).
- `HowItWorks.tsx` — pinned sticky scene driving `PhoneMock` + steps (client).
- `Features.tsx` — feature grid (from `LandingSections`).
- `Stats.tsx` — count-up figures (client).
- `Testimonials.tsx` — quote cards (from `LandingSections`).
- `CtaBand.tsx` — final CTA (from `LandingSections`).
- `Companies.tsx` — **restyle** existing studios strip.
- `index.ts` — **update** barrel exports.
- `page.tsx` — **rewrite** composition; delete `LandingSections.tsx`.
- `src/components/landing/LandingBar.tsx` — **modify**: anchor links, `Reviews` route, scroll shadow, keep mobile menu working.
- `src/app/globals.css` — **modify**: add `scroll-margin-top` for anchor targets + `marquee`/`float` keyframes + `.landing-mesh` helpers.
- `messages/*.json` (next-intl catalogs) — **modify**: add `landing.*` marketing keys.

---

## Task 1: Shared motion helpers + Reveal primitive

**Files:**
- Create: `src/app/(landing)/components/motion.ts`
- Create: `src/app/(landing)/components/Reveal.tsx`

**Interfaces:**
- Produces:
  - `EASE_OUT: [number,number,number,number]` and `useLandingReducedMotion(): boolean` from `motion.ts`.
  - `Reveal` React component: `{ children: ReactNode; delay?: number; y?: number; className?: string; as?: keyof JSX.IntrinsicElements }`.

- [ ] **Step 1: Create `motion.ts`**

```ts
"use client";

import { useReducedMotion } from "framer-motion";

/** Shared ease for landing reveals/transitions. */
export const EASE_OUT: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

/** True when the user prefers reduced motion (SSR-safe: false until mounted). */
export function useLandingReducedMotion(): boolean {
  return useReducedMotion() ?? false;
}
```

- [ ] **Step 2: Create `Reveal.tsx`**

```tsx
"use client";

import { motion } from "framer-motion";
import { ReactNode } from "react";

import { EASE_OUT, useLandingReducedMotion } from "./motion";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

/** Fades + slides its children in the first time they enter the viewport.
 *  Resolves immediately (no motion) when the user prefers reduced motion. */
export const Reveal = ({ children, delay = 0, y = 34, className }: RevealProps) => {
  const reduce = useLandingReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
};
```

- [ ] **Step 3: Lint + format**

Run: `npx biome lint src/app/\(landing\)/components/motion.ts src/app/\(landing\)/components/Reveal.tsx && npx biome format src/app/\(landing\)/components/motion.ts src/app/\(landing\)/components/Reveal.tsx`
Expected: no errors.

- [ ] **Step 4: Type-check via build (fast path)**

Run: `npx tsc --noEmit`
Expected: no new type errors from these files.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(landing)/components/motion.ts" "src/app/(landing)/components/Reveal.tsx"
git commit -m "feat(landing): add Reveal primitive and motion helpers"
```

---

## Task 2: Poster data + PosterCard

**Files:**
- Create: `src/app/(landing)/components/posters.ts`
- Create: `src/app/(landing)/components/PosterCard.tsx`

**Interfaces:**
- Produces:
  - `type Poster = { id: string; name: string; genre: string; rating: string; year: string; runtime: string; art: string }`
  - `POSTERS: Poster[]` (5 placeholder titles).
  - `PosterCard` component: `{ poster: Poster; className?: string }`.
- Note: `art` is a Tailwind arbitrary background gradient class string; posters are placeholders until TMDB images land (spec §8).

- [ ] **Step 1: Create `posters.ts`**

```ts
export type Poster = {
  id: string;
  name: string;
  genre: string;
  rating: string;
  year: string;
  runtime: string;
  /** Tailwind background utility (arbitrary gradient) used as placeholder art. */
  art: string;
};

export const POSTERS: Poster[] = [
  { id: "neon-harbor",   name: "Neon Harbor",   genre: "Sci-Fi Thriller", rating: "8.4", year: "2025", runtime: "2h 04m", art: "bg-[radial-gradient(120%_90%_at_30%_20%,#3b4a8f,#10142e_70%)]" },
  { id: "golden-hour",   name: "Golden Hour",   genre: "Romance",         rating: "7.9", year: "2024", runtime: "1h 48m", art: "bg-[radial-gradient(120%_90%_at_70%_25%,#7a4a2c,#1a0f14_72%)]" },
  { id: "the-last-orbit",name: "The Last Orbit",genre: "Adventure",       rating: "8.7", year: "2025", runtime: "2h 18m", art: "bg-[radial-gradient(120%_100%_at_40%_10%,#2f6a63,#08131a_72%)]" },
  { id: "velvet-static", name: "Velvet Static", genre: "Mystery",         rating: "8.1", year: "2023", runtime: "1h 57m", art: "bg-[radial-gradient(120%_90%_at_60%_20%,#6b2f52,#140a18_72%)]" },
  { id: "paper-tigers",  name: "Paper Tigers",  genre: "Drama",           rating: "7.6", year: "2024", runtime: "2h 02m", art: "bg-[radial-gradient(120%_90%_at_35%_15%,#4a5aa0,#0b1030_72%)]" },
];
```

- [ ] **Step 2: Create `PosterCard.tsx`**

```tsx
import { clsx } from "clsx";

import { Poster } from "./posters";

interface PosterCardProps {
  poster: Poster;
  className?: string;
}

/** A movie poster with a dark gradient scrim and title/genre/rating footer. */
export const PosterCard = ({ poster, className }: PosterCardProps) => (
  <div
    className={clsx(
      "relative overflow-hidden rounded-[var(--radius-xl)] border border-hairline shadow-[var(--shadow-lg)]",
      className,
    )}
  >
    <div className={clsx("absolute inset-0", poster.art)} />
    <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_38%,rgba(6,8,16,0.86)_100%)]" />
    <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-white">
      <div className="text-[0.7rem] uppercase tracking-[0.18em] text-white/70">
        {poster.genre}
      </div>
      <div className="mt-1 font-technovier text-2xl uppercase leading-none tracking-wide">
        {poster.name}
      </div>
      <div className="mt-2 flex items-center gap-2 text-[0.82rem] text-white/85">
        <span className="font-semibold text-rating-star">★ {poster.rating}</span>
        <span className="rounded-full border border-white/25 px-2 py-0.5 text-[0.72rem]">{poster.year}</span>
        <span className="rounded-full border border-white/25 px-2 py-0.5 text-[0.72rem]">{poster.runtime}</span>
      </div>
    </div>
  </div>
);
```

- [ ] **Step 3: Lint + format**

Run: `npx biome lint "src/app/(landing)/components/posters.ts" "src/app/(landing)/components/PosterCard.tsx" && npx biome format "src/app/(landing)/components/posters.ts" "src/app/(landing)/components/PosterCard.tsx"`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(landing)/components/posters.ts" "src/app/(landing)/components/PosterCard.tsx"
git commit -m "feat(landing): add poster data and PosterCard"
```

---

## Task 3: SwipeDeck (hero animated deck)

**Files:**
- Create: `src/app/(landing)/components/SwipeDeck.tsx`

**Interfaces:**
- Consumes: `POSTERS`, `Poster` (Task 2), `PosterCard` (Task 2), `useLandingReducedMotion` (Task 1).
- Produces: `SwipeDeck` component `{ className?: string }`.

**Behavior:** Renders the top 4 posters stacked. On a timer the top card flashes a Like/Nope stamp and animates off; every other cycle is a "match" that shows the gold burst overlay. Under reduced motion it renders a static stack with no timers.

- [ ] **Step 1: Create `SwipeDeck.tsx`**

```tsx
"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { useLandingReducedMotion } from "./motion";
import { POSTERS } from "./posters";
import { PosterCard } from "./PosterCard";

/** Auto-playing stack of poster cards that alternates like/nope swipes and
 *  celebrates a "match" on every other cycle. Static under reduced motion. */
export const SwipeDeck = ({ className }: { className?: string }) => {
  const reduce = useLandingReducedMotion();
  const [queue, setQueue] = useState(POSTERS);
  const [step, setStep] = useState(0);
  const [leaving, setLeaving] = useState<null | "like" | "nope">(null);
  const [match, setMatch] = useState(false);

  useEffect(() => {
    if (reduce) return;
    let t: ReturnType<typeof setTimeout>;
    const run = () => {
      const isMatch = step % 2 === 1;
      setLeaving(isMatch ? "like" : "nope");
      if (isMatch) t = setTimeout(() => setMatch(true), 260);
      t = setTimeout(() => {
        setMatch(false);
        setLeaving(null);
        setQueue((q) => [...q.slice(1), q[0]]);
        setStep((s) => s + 1);
      }, isMatch ? 1650 : 1100);
    };
    const interval = setTimeout(run, step === 0 ? 900 : 0);
    return () => {
      clearTimeout(interval);
      clearTimeout(t);
    };
  }, [step, reduce]);

  const visible = queue.slice(0, 4);

  return (
    <div className={`relative mx-auto h-[470px] w-[min(360px,82vw)] ${className ?? ""}`}>
      {visible.map((poster, i) => {
        const isTop = i === 0;
        const leavingTransform =
          isTop && leaving
            ? { x: leaving === "like" ? 150 : -150, y: -40, rotate: leaving === "like" ? 16 : -16, opacity: 0 }
            : { x: 0, y: i * 10, rotate: 0, opacity: i > 3 ? 0 : 1, scale: 1 - i * 0.03 };
        return (
          <motion.div
            key={poster.id}
            className="absolute inset-0"
            style={{ zIndex: visible.length - i }}
            initial={false}
            animate={reduce ? { y: i * 10, scale: 1 - i * 0.03 } : leavingTransform}
            transition={{ duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <PosterCard poster={poster} className="h-full w-full" />
            {isTop && !reduce && (
              <>
                <span
                  className={`absolute left-5 top-5 rotate-[-14deg] rounded-lg border-[3px] border-[#37d38a] px-3 py-1 font-technovier text-lg uppercase tracking-wide text-[#37d38a] transition-opacity ${leaving === "like" ? "opacity-100" : "opacity-0"}`}
                >
                  Like
                </span>
                <span
                  className={`absolute right-5 top-5 rotate-[14deg] rounded-lg border-[3px] border-[#ff5d6c] px-3 py-1 font-technovier text-lg uppercase tracking-wide text-[#ff5d6c] transition-opacity ${leaving === "nope" ? "opacity-100" : "opacity-0"}`}
                >
                  Nope
                </span>
              </>
            )}
          </motion.div>
        );
      })}

      <AnimatePresence>
        {match && (
          <motion.div
            className="absolute inset-0 z-30 grid place-items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="rounded-[var(--radius-xl)] border border-hairline bg-surface-solid p-6 text-center shadow-[var(--shadow-lg)]"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
            >
              <div className="text-4xl">💛</div>
              <div className="mt-1 font-technovier text-xl uppercase tracking-wide text-[color:var(--gold,#e0b034)]">
                It&apos;s a match!
              </div>
              <small className="mt-1 block text-muted-foreground">
                You both want to watch this
              </small>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="absolute inset-x-0 -bottom-11 text-center text-[0.82rem] text-muted-foreground">
        You swipe · your partner swipes · Cinematik finds the overlap
      </p>
    </div>
  );
};
```

- [ ] **Step 2: Lint + format**

Run: `npx biome lint "src/app/(landing)/components/SwipeDeck.tsx" && npx biome format "src/app/(landing)/components/SwipeDeck.tsx"`
Expected: no errors.

- [ ] **Step 3: Note on `bg-surface-solid` / `--gold`**

If Tailwind class `bg-surface-solid` or token `--gold` is not resolvable, confirm against `src/app/globals.css` `@theme` block. `--surface-solid` and `--rating-star` exist; if there is no `--gold` token, use `text-rating-star` instead of `text-[color:var(--gold)]`, and `bg-[color:var(--surface-solid)]` if `bg-surface-solid` isn't generated. Adjust these two references only.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(landing)/components/SwipeDeck.tsx"
git commit -m "feat(landing): add animated hero swipe deck"
```

---

## Task 4: Hero rewrite

**Files:**
- Modify (rewrite): `src/app/(landing)/components/Hero.tsx`
- Modify: `src/app/globals.css` (add `.landing-mesh-a` / `.landing-mesh-b` helpers + `scroll-margin-top`)

**Interfaces:**
- Consumes: `SwipeDeck` (Task 3), `AppLink` (existing), `CustomLink` (existing), `useTranslations`.
- Produces: `Hero` component (default section for the landing top).

- [ ] **Step 1: Add CSS helpers to `src/app/globals.css`** (append near the end, after existing rules)

```css
/* Landing anchor offset so headings clear the fixed nav */
section[id],
header[id] {
  scroll-margin-top: 84px;
}

/* Landing ambient mesh blobs */
.landing-mesh {
  position: absolute;
  border-radius: 50%;
  filter: blur(70px);
  z-index: 0;
  pointer-events: none;
}
.landing-mesh-a { width: 620px; height: 620px; background: var(--mesh-a); top: -180px; right: -140px; }
.landing-mesh-b { width: 460px; height: 460px; background: var(--mesh-b); bottom: -160px; left: -120px; }

/* Marquee + float keyframes */
@keyframes landing-scroll { to { transform: translateX(-50%); } }
@keyframes landing-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }

@media (prefers-reduced-motion: reduce) {
  .landing-marquee-track { animation: none !important; }
  .landing-float { animation: none !important; }
}
```

- [ ] **Step 2: Rewrite `Hero.tsx`**

```tsx
"use client";

import { useTranslations } from "next-intl";

import { AppLink } from "@/app/(landing)/components";
import { CustomLink } from "@/components/common";

import { SwipeDeck } from "./SwipeDeck";

/** Hero: thesis headline + CTAs on the left, animated swipe deck on the right,
 *  over ambient mesh blobs. */
export const Hero = () => {
  const t = useTranslations("landing.hero");

  return (
    <header
      id="top"
      className="relative overflow-hidden pt-6"
    >
      <div className="landing-mesh landing-mesh-a" />
      <div className="landing-mesh landing-mesh-b" />

      <div className="relative z-10 grid min-h-[calc(100vh-66px)] grid-cols-1 items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
        <div className="text-center lg:text-left">
          <span className="inline-flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.22em] text-primary">
            <span className="inline-block h-0.5 w-6 bg-rating-star" />
            {t("eyebrow")}
          </span>
          <h1 className="mt-5 font-technovier text-[clamp(2.7rem,7vw,5.4rem)] uppercase leading-[0.96] tracking-wide text-foreground text-balance">
            {t("titleLine1")}
            <br />
            <span className="text-rating-star">{t("titleLine2")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[34ch] text-lg leading-relaxed text-muted-foreground lg:mx-0">
            {t("subtitle")}
          </p>
          <div className="mt-9">
            <AppLink />
          </div>
        </div>

        <div className="relative z-20">
          <SwipeDeck />
        </div>
      </div>
    </header>
  );
};
```

- [ ] **Step 3: Lint + format both files**

Run: `npx biome lint "src/app/(landing)/components/Hero.tsx" && npx biome format "src/app/(landing)/components/Hero.tsx" src/app/globals.css`
Expected: no errors.

- [ ] **Step 4: Browser check**

Run `npm run dev`, open `/`. Verify: hero fills the viewport, deck auto-swipes and shows a match burst, mesh blobs visible, CTAs render (`AppLink` login/app buttons). Toggle reduced motion (OS setting) → deck is a static stack.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(landing)/components/Hero.tsx" src/app/globals.css
git commit -m "feat(landing): rebuild hero with swipe deck and mesh background"
```

---

## Task 5: Marquee

**Files:**
- Create: `src/app/(landing)/components/Marquee.tsx`

**Interfaces:**
- Produces: `Marquee` component (no props).

- [ ] **Step 1: Create `Marquee.tsx`**

```tsx
"use client";

const WORDS = [
  "Sci-Fi", "Comedy", "Thriller", "Rom-Com", "Horror", "Documentary",
  "Animation", "Drama", "Action", "Cult Classics", "Date Night", "Feel-Good",
];

/** Seamless looping strip of genre/mood words (film-reel feel). Duplicated
 *  content + 50% translate keeps the loop seamless. Paused under reduced motion. */
export const Marquee = () => {
  const items = [...WORDS, ...WORDS];
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden border-y border-hairline bg-[color:var(--surface-solid)] py-4"
    >
      <div
        className="landing-marquee-track inline-flex gap-10 whitespace-nowrap"
        style={{ animation: "landing-scroll 34s linear infinite", willChange: "transform" }}
      >
        {items.map((w, i) => (
          <span
            key={`${w}-${i}`}
            className="inline-flex items-center gap-10 font-technovier text-lg uppercase tracking-wide text-[color:var(--muted)]"
          >
            {w}
            <span className="text-xs text-rating-star">★</span>
          </span>
        ))}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Lint + format**

Run: `npx biome lint "src/app/(landing)/components/Marquee.tsx" && npx biome format "src/app/(landing)/components/Marquee.tsx"`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(landing)/components/Marquee.tsx"
git commit -m "feat(landing): add genre marquee strip"
```

---

## Task 6: PhoneMock (device + screens)

**Files:**
- Create: `src/app/(landing)/components/PhoneMock.tsx`

**Interfaces:**
- Consumes: `useLandingReducedMotion` (Task 1).
- Produces: `PhoneMock` component `{ active: 0 | 1 | 2 }` — `active` selects which screen (Invite / Swipe / Match) is shown.

**Note:** Screens are app-styled placeholders; real screenshots replace the panel bodies later (spec §8). Uses the inline Cinematik logo SVG for the in-app top bar.

- [ ] **Step 1: Create `PhoneMock.tsx`**

```tsx
"use client";

import Image from "next/image";

import { useLandingReducedMotion } from "./motion";

const SCREENS = [0, 1, 2] as const;

/** A phone device mockup whose screen shows one of three app states.
 *  Panels crossfade based on `active`. */
export const PhoneMock = ({ active }: { active: 0 | 1 | 2 }) => {
  const reduce = useLandingReducedMotion();

  return (
    <div className="relative">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -z-0 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, var(--mesh-a), transparent 68%)" }}
      />
      <div
        className={`relative z-10 h-[612px] w-[300px] rounded-[46px] bg-[linear-gradient(155deg,#2b3040,#14171f)] p-[11px] shadow-[var(--shadow-lg),inset_0_1px_1px_rgba(255,255,255,0.14)] ${reduce ? "" : "landing-float"}`}
        style={reduce ? undefined : { animation: "landing-float 6s ease-in-out infinite" }}
      >
        <div className="relative h-full w-full overflow-hidden rounded-[36px] bg-[#0a0d18]">
          {/* dynamic island */}
          <div className="absolute left-1/2 top-3 z-20 h-[26px] w-[88px] -translate-x-1/2 rounded-2xl bg-[#05060a]" />
          <div className="absolute inset-0 bg-[radial-gradient(130%_60%_at_50%_-5%,#26305e,#0a0d18_72%)]" />

          {/* in-app top bar */}
          <div className="absolute inset-x-0 top-9 z-[15] flex items-center justify-between px-4 text-[#eef0ff]">
            <span className="flex items-center gap-1.5 text-[0.72rem] font-extrabold uppercase tracking-wide">
              <Image src="/icons/Logo.svg" alt="" width={16} height={18} />
              Cinematik
            </span>
            <span className="flex">
              <i className="-ml-1.5 inline-block h-5 w-5 rounded-full border-[1.5px] border-[#0a0d18] bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)]" />
              <i className="-ml-1.5 inline-block h-5 w-5 rounded-full border-[1.5px] border-[#0a0d18] bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)]" />
            </span>
          </div>

          {/* Screen 0: Invite */}
          <ScreenPanel show={active === 0}>
            <div className="mt-4 text-center text-[#eef0ff]">
              <h4 className="my-1 text-[1.05rem] uppercase tracking-wide">Invite your partner</h4>
              <div className="my-5 flex items-center justify-center gap-1">
                <div className="grid h-14 w-14 place-items-center rounded-full bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)] text-2xl">🧑</div>
                <div className="h-[3px] w-10 bg-[linear-gradient(90deg,#8b9ae8,#f0c85c)]" />
                <div className="grid h-14 w-14 place-items-center rounded-full bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)] text-2xl">👩</div>
              </div>
              <div className="mt-4 rounded-[10px] border border-dashed border-[#8b9ae8]/50 bg-[#8b9ae8]/20 p-3 font-mono text-xl tracking-[0.4em] text-[#a8b4ff]">
                MOVIE-42
              </div>
              <div className="mt-4 text-xs text-[#8b90ab]">Share the code — you&apos;re in the same room now.</div>
            </div>
          </ScreenPanel>

          {/* Screen 1: Swipe */}
          <ScreenPanel show={active === 1}>
            <div className="relative flex-1">
              <div className="absolute inset-x-3 top-1.5 flex justify-between text-[0.68rem] text-[#c3c8e2]">
                <span>You ✓</span>
                <span>Partner <b className="text-[#37d38a]">swiping…</b></span>
              </div>
              <div className="absolute inset-x-3 bottom-[60px] top-6 overflow-hidden rounded-2xl border border-white/12 bg-[radial-gradient(120%_100%_at_40%_10%,#2f6a63,#08131a_72%)]">
                <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,rgba(6,8,16,0.9))] p-4 text-white">
                  <b className="text-base uppercase tracking-wide">Neon Harbor</b>
                  <small className="mt-1 block text-rating-star">★ 8.4 · Sci-fi thriller</small>
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-1.5 flex justify-center gap-6">
                <div className="grid h-[52px] w-[52px] place-items-center rounded-full border border-white/15 bg-white/5 text-2xl text-[#ff5d6c]">✕</div>
                <div className="grid h-[52px] w-[52px] place-items-center rounded-full border border-white/15 bg-white/5 text-2xl text-[#37d38a]">♥</div>
              </div>
            </div>
          </ScreenPanel>

          {/* Screen 2: Match */}
          <ScreenPanel show={active === 2}>
            <div className="flex flex-1 flex-col items-center justify-center text-center text-[#eef0ff]">
              <div className="text-5xl">💛</div>
              <h4 className="my-2 text-xl uppercase tracking-wide text-rating-star">It&apos;s a match!</h4>
              <div className="relative mt-2 h-[170px] w-[120px] overflow-hidden rounded-xl bg-[radial-gradient(120%_90%_at_40%_10%,#4a5aa0,#0b1030_72%)] shadow-[0_16px_40px_rgba(0,0,0,0.5)]">
                <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,rgba(6,8,16,0.9))] p-2 text-left">
                  <b className="text-[0.7rem] uppercase leading-tight">The Last Orbit</b>
                  <small className="block text-[0.62rem] text-rating-star">★ 8.7 · Adventure</small>
                </div>
              </div>
              <div className="mt-5 rounded-[10px] bg-rating-star px-5 py-2 text-[0.85rem] font-extrabold uppercase tracking-wide text-[#191100]">
                Watch tonight
              </div>
              <div className="mt-3 text-xs text-[#c3c8e2]">Added to your shared library</div>
            </div>
          </ScreenPanel>
        </div>
      </div>
    </div>
  );
};

/** One crossfading screen inside the phone. */
const ScreenPanel = ({ show, children }: { show: boolean; children: React.ReactNode }) => (
  <div
    className={`absolute inset-0 flex flex-col px-4 pb-4 pt-[3.2rem] transition-[opacity,transform] duration-500 ${show ? "opacity-100" : "scale-[1.04] opacity-0"}`}
  >
    {children}
  </div>
);

void SCREENS;
```

- [ ] **Step 2: Remove the unused `SCREENS` guard**

Delete the `const SCREENS = [0, 1, 2] as const;` line and the trailing `void SCREENS;` line (they were only illustrative). Ensure no lint warning for unused vars remains.

- [ ] **Step 3: Lint + format**

Run: `npx biome lint "src/app/(landing)/components/PhoneMock.tsx" && npx biome format "src/app/(landing)/components/PhoneMock.tsx"`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(landing)/components/PhoneMock.tsx"
git commit -m "feat(landing): add phone device mockup with app screens"
```

---

## Task 7: HowItWorks (pinned scroll)

**Files:**
- Create: `src/app/(landing)/components/HowItWorks.tsx`

**Interfaces:**
- Consumes: `PhoneMock` (Task 6), `Reveal` (Task 1), `useInView` from `react-intersection-observer`.
- Produces: `HowItWorks` component (section `id="how"`).

**Behavior:** Three tall step blocks; a sticky phone column stays pinned while they scroll. Each step uses `useInView` (center of viewport) to set the active index, which drives the phone screen and the highlighted step card. On narrow screens the phone renders once (non-sticky) below the steps.

- [ ] **Step 1: Create `HowItWorks.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useInView } from "react-intersection-observer";

import { Reveal } from "./Reveal";
import { PhoneMock } from "./PhoneMock";

const STEPS = [
  { n: "STEP 01", title: "Invite & sync",   body: "Send your partner a code. You're both looking at the exact same deck of titles, in real time." },
  { n: "STEP 02", title: "Swipe together",  body: "Like the ones you'd actually watch, skip the rest. Tuned to both of your tastes as you go." },
  { n: "STEP 03", title: "Match & watch",   body: "The second you both like the same title, Cinematik celebrates the match and saves it to your shared library." },
] as const;

export const HowItWorks = () => {
  const [active, setActive] = useState<0 | 1 | 2>(0);

  return (
    <section id="how" className="relative py-20">
      <Reveal className="mx-auto mb-14 max-w-xl text-center">
        <span className="inline-flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.22em] text-primary">
          <span className="inline-block h-0.5 w-6 bg-rating-star" />
          Three steps
        </span>
        <h2 className="mt-4 font-technovier text-[clamp(2rem,4.5vw,3.3rem)] uppercase tracking-wide text-foreground text-balance">
          How movie night gets decided
        </h2>
        <p className="mx-auto mt-4 max-w-[52ch] text-muted-foreground">
          No more “I don’t know, what do you want to watch?” Cinematik turns the standoff into a two-minute game you play together.
        </p>
      </Reveal>

      {/* Desktop: pinned phone + scrolling steps */}
      <div className="hidden grid-cols-2 items-start gap-16 lg:grid">
        <div className="sticky top-[calc(66px+2rem)] flex h-[calc(100vh-66px-4rem)] items-center justify-center">
          <PhoneMock active={active} />
        </div>
        <div>
          {STEPS.map((s, i) => (
            <StepBlock key={s.n} step={s} index={i} onEnter={() => setActive(i as 0 | 1 | 2)} active={active === i} />
          ))}
        </div>
      </div>

      {/* Mobile: static phone then simple step cards */}
      <div className="lg:hidden">
        <div className="mb-8 flex justify-center">
          <PhoneMock active={2} />
        </div>
        <div className="flex flex-col gap-4">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border border-hairline bg-surface p-6 backdrop-blur-sm">
              <div className="font-technovier text-sm tracking-widest text-primary">{s.n}</div>
              <h3 className="my-2 text-xl uppercase tracking-wide text-foreground">{s.title}</h3>
              <p className="text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/** A full-height step block that reports when it reaches viewport center. */
const StepBlock = ({
  step,
  index,
  onEnter,
  active,
}: {
  step: (typeof STEPS)[number];
  index: number;
  onEnter: () => void;
  active: boolean;
}) => {
  const { ref } = useInView({
    rootMargin: "-45% 0px -45% 0px",
    onChange: (inView) => inView && onEnter(),
  });

  return (
    <div ref={ref} className="flex min-h-[70vh] items-center">
      <div
        className={`rounded-2xl border p-8 backdrop-blur-sm transition-all duration-300 ${
          active
            ? "translate-x-1.5 border-primary bg-[color:var(--surface-solid)] opacity-100 shadow-[var(--shadow-sm)]"
            : "border-hairline bg-surface opacity-50"
        }`}
      >
        <div className="font-technovier text-sm tracking-widest text-primary">{step.n}</div>
        <h3 className="my-2 text-2xl uppercase tracking-wide text-foreground">{step.title}</h3>
        <p className="text-muted-foreground">{step.body}</p>
        <span className="sr-only">{index + 1}</span>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Lint + format**

Run: `npx biome lint "src/app/(landing)/components/HowItWorks.tsx" && npx biome format "src/app/(landing)/components/HowItWorks.tsx"`
Expected: no errors.

- [ ] **Step 3: Browser check**

Run `npm run dev`, scroll through `#how`. Verify: phone stays pinned on desktop while steps scroll; active step highlights and the phone screen changes Invite→Swipe→Match; mobile shows static phone + 3 cards.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(landing)/components/HowItWorks.tsx"
git commit -m "feat(landing): add pinned how-it-works scroll section"
```

---

## Task 8: Features, Testimonials, CtaBand (decompose LandingSections)

**Files:**
- Create: `src/app/(landing)/components/Features.tsx`
- Create: `src/app/(landing)/components/Testimonials.tsx`
- Create: `src/app/(landing)/components/CtaBand.tsx`

**Interfaces:**
- Consumes: `Reveal` (Task 1), MUI icons, `CustomLink` (existing).
- Produces: `Features`, `Testimonials`, `CtaBand` components.

- [ ] **Step 1: Create `Features.tsx`** (copy/icons preserved from current `LandingSections`)

```tsx
"use client";

import CollectionsBookmarkIcon from "@mui/icons-material/CollectionsBookmark";
import DevicesIcon from "@mui/icons-material/Devices";
import FavoriteIcon from "@mui/icons-material/Favorite";
import type { SvgIconComponent } from "@mui/icons-material";

import { Reveal } from "./Reveal";

const FEATURES: { icon: SvgIconComponent; title: string; body: string }[] = [
  { icon: FavoriteIcon, title: "Swipe in sync", body: "Invite your partner and swipe the same deck at the same time. When you both like a title, Pairs celebrates the match instantly." },
  { icon: CollectionsBookmarkIcon, title: "One shared library", body: "Favorites and watched history live together. Track what you've seen and what's still waiting for movie night." },
  { icon: DevicesIcon, title: "Every screen", body: "Phone, tablet or laptop — your lists, matches and progress follow you seamlessly, picking up right where you left off." },
];

export const Features = () => (
  <section id="features" className="py-20">
    <Reveal className="mb-14 max-w-2xl">
      <span className="inline-flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.22em] text-primary">
        <span className="inline-block h-0.5 w-6 bg-rating-star" />
        One app for the whole watch night
      </span>
      <h2 className="mt-4 font-technovier text-[clamp(2rem,4.5vw,3.3rem)] uppercase tracking-wide text-foreground text-balance">
        Everything a shared queue should be
      </h2>
    </Reveal>
    <div className="grid gap-6 md:grid-cols-3">
      {FEATURES.map(({ icon: Icon, title, body }, i) => (
        <Reveal key={title} delay={0.09 * (i + 1)}>
          <div className="group h-full rounded-[var(--radius-lg)] border border-hairline bg-surface p-8 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-primary hover:shadow-[var(--shadow-lg)]">
            <span className="mb-5 flex h-13 w-13 items-center justify-center rounded-[var(--radius-md)] bg-bg-icon text-primary" style={{ height: 52, width: 52 }}>
              <Icon />
            </span>
            <h3 className="mb-2 text-xl uppercase tracking-wide text-foreground">{title}</h3>
            <p className="text-muted-foreground">{body}</p>
          </div>
        </Reveal>
      ))}
    </div>
  </section>
);
```

- [ ] **Step 2: Create `Testimonials.tsx`**

```tsx
"use client";

import StarIcon from "@mui/icons-material/Star";

import { Reveal } from "./Reveal";

const REVIEWS: { img: number; name: string; role: string; quote: string }[] = [
  { img: 8,  name: "Maya & Theo", role: "Friday-night regulars", quote: "We used to spend 30 minutes just picking. Now we swipe for two minutes and the match makes the call for us." },
  { img: 32, name: "Jordan P.",   role: "Serial re-watcher",     quote: "The shared library is the killer feature. I finally stopped re-adding films my partner already watched." },
  { img: 15, name: "Sam & Alex",  role: "Long-distance couple",  quote: "Works exactly the same on my phone and our TV browser. Setup took under a minute — now it's our ritual." },
];

export const Testimonials = () => (
  <section id="loved" className="py-20">
    <Reveal className="mx-auto mb-14 max-w-xl text-center">
      <span className="inline-flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.22em] text-primary">
        <span className="inline-block h-0.5 w-6 bg-rating-star" />
        Loved by movie nights
      </span>
      <h2 className="mt-4 font-technovier text-[clamp(2rem,4.5vw,3.3rem)] uppercase tracking-wide text-foreground text-balance">
        The debate is over
      </h2>
    </Reveal>
    <div className="grid gap-6 md:grid-cols-3">
      {REVIEWS.map(({ img, name, role, quote }, i) => (
        <Reveal key={name} delay={0.09 * (i + 1)}>
          <div className="flex h-full flex-col gap-4 rounded-[var(--radius-lg)] border border-hairline bg-surface p-8 backdrop-blur-sm">
            <div className="flex gap-0.5 text-rating-star">
              {Array.from({ length: 5 }).map((_, s) => (
                <StarIcon key={s} fontSize="small" />
              ))}
            </div>
            <p className="text-lg leading-relaxed text-foreground">“{quote}”</p>
            <div className="mt-auto flex items-center gap-3">
              <img src={`https://i.pravatar.cc/80?img=${img}`} alt="" className="h-10 w-10 rounded-full object-cover" />
              <span>
                <b className="block text-foreground">{name}</b>
                <small className="text-muted-foreground">{role}</small>
              </span>
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  </section>
);
```

- [ ] **Step 3: Create `CtaBand.tsx`**

```tsx
import { CustomLink } from "@/components/common";

export const CtaBand = () => (
  <section id="cta" className="py-20">
    <div className="relative overflow-hidden rounded-[28px] p-[clamp(3rem,7vw,5.5rem)] text-center shadow-[var(--shadow-lg)]">
      <div className="absolute inset-0 z-0 bg-[linear-gradient(125deg,#4b5cc0,#6b7fd7_45%,#d9a83c)]" />
      <div className="absolute -right-20 -top-40 z-0 h-[400px] w-[400px] rounded-full bg-[rgba(240,200,92,0.35)] blur-[80px]" />
      <div className="relative z-10">
        <h2 className="font-technovier text-[clamp(2rem,5vw,3.6rem)] uppercase leading-none tracking-wide text-white">
          Your next movie night
          <br />
          is one swipe away
        </h2>
        <p className="mx-auto mt-5 max-w-[46ch] text-lg text-white/90">
          Create a free account, invite your partner, and let Cinematik settle the debate tonight.
        </p>
        <CustomLink
          href="/sign-up"
          className="mt-9 inline-flex rounded-[var(--radius-md)] bg-white px-8 py-3 font-semibold text-primary shadow-[var(--shadow-sm)] transition-transform duration-[var(--hover-transition)] ease-[var(--hover-time-function)] hover:-translate-y-0.5"
        >
          Get started free →
        </CustomLink>
      </div>
    </div>
  </section>
);
```

- [ ] **Step 4: Lint + format the three files**

Run: `npx biome lint "src/app/(landing)/components/Features.tsx" "src/app/(landing)/components/Testimonials.tsx" "src/app/(landing)/components/CtaBand.tsx" && npx biome format "src/app/(landing)/components/Features.tsx" "src/app/(landing)/components/Testimonials.tsx" "src/app/(landing)/components/CtaBand.tsx"`
Expected: no errors. (If `h-13 w-13` arbitrary sizes are flagged, they are overridden by the inline `style` — remove the `h-13 w-13` classes to silence.)

- [ ] **Step 5: Commit**

```bash
git add "src/app/(landing)/components/Features.tsx" "src/app/(landing)/components/Testimonials.tsx" "src/app/(landing)/components/CtaBand.tsx"
git commit -m "feat(landing): split features, testimonials and CTA into components"
```

---

## Task 9: Stats (count-up)

**Files:**
- Create: `src/app/(landing)/components/Stats.tsx`

**Interfaces:**
- Consumes: `useLandingReducedMotion` (Task 1); `animate`, `useInView` from `framer-motion`.
- Produces: `Stats` component.

- [ ] **Step 1: Create `Stats.tsx`**

```tsx
"use client";

import { animate, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useLandingReducedMotion } from "./motion";

type Stat = { to: number; decimals: number; suffix: string; label: string };

const STATS: Stat[] = [
  { to: 2,   decimals: 0, suffix: "M+", label: "Titles to match on" },
  { to: 90,  decimals: 0, suffix: "s",  label: "Avg. time to decide" },
  { to: 4.9, decimals: 1, suffix: "★",  label: "Average rating" },
];

export const Stats = () => (
  <section className="py-12">
    <div className="grid gap-6 text-center sm:grid-cols-3">
      {STATS.map((s) => (
        <Counter key={s.label} stat={s} />
      ))}
    </div>
  </section>
);

const Counter = ({ stat }: { stat: Stat }) => {
  const reduce = useLandingReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setValue(stat.to);
      return;
    }
    const controls = animate(0, stat.to, {
      duration: 1.4,
      ease: [0.2, 0.7, 0.2, 1],
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [inView, reduce, stat.to]);

  return (
    <div ref={ref}>
      <div className="bg-[linear-gradient(135deg,var(--primary),var(--rating-star))] bg-clip-text font-technovier text-[clamp(2.6rem,6vw,4.2rem)] leading-none text-transparent [font-variant-numeric:tabular-nums]">
        {value.toFixed(stat.decimals)}
        {stat.suffix}
      </div>
      <div className="mt-2 text-[0.82rem] uppercase tracking-[0.14em] text-muted-foreground">
        {stat.label}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Lint + format**

Run: `npx biome lint "src/app/(landing)/components/Stats.tsx" && npx biome format "src/app/(landing)/components/Stats.tsx"`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(landing)/components/Stats.tsx"
git commit -m "feat(landing): add count-up stats band"
```

---

## Task 10: Restyle Companies strip

**Files:**
- Modify: `src/app/(landing)/components/Companies.tsx`

**Interfaces:**
- Produces: `Companies` (unchanged export; layout/styling updated, logo list preserved).

- [ ] **Step 1: Replace `Companies.tsx` body** (keep the existing `companyLogos` array and imports; replace the returned JSX)

```tsx
  return (
    <section className="py-12">
      <p className="mb-6 text-center text-[0.82rem] uppercase tracking-[0.14em] text-muted-foreground">
        {`${tUniversal("movies")} ${tHome("companiesTitle")}`}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-8 opacity-60">
        {companyLogos.map((logo) => (
          <Image key={logo.src} src={logo.src} alt={logo.alt} width={logo.width} height={logo.height} />
        ))}
      </div>
    </section>
  );
```

- [ ] **Step 2: Lint + format**

Run: `npx biome lint "src/app/(landing)/components/Companies.tsx" && npx biome format "src/app/(landing)/components/Companies.tsx"`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(landing)/components/Companies.tsx"
git commit -m "refactor(landing): restyle studios strip"
```

---

## Task 11: LandingBar nav updates

**Files:**
- Modify: `src/components/landing/LandingBar.tsx`

**Interfaces:**
- Consumes: existing `ThemeSwitcher`, `CustomLink`, logo image, mobile `Menu`.
- Produces: nav with anchor links (`#how`, `#features`), `Reviews` → `/reviews`, a scroll-triggered border/background, and a working mobile menu.

**Note:** Preserve the existing structure and logged-in `UserBar`. This task adjusts the links array + adds a scroll-state class; do not rewrite the whole component.

- [ ] **Step 1: Read current `LandingBar.tsx`** to locate the `pages` array and the nav container element.

Run: `sed -n '70,220p' src/components/landing/LandingBar.tsx`

- [ ] **Step 2: Set the desktop nav links** to:
  - `How it works` → `#how` (anchor)
  - `Features` → `#features` (anchor)
  - `Reviews` → `/reviews` (route, existing `CustomLink`)

Use `CustomLink href="#how"` / `href="#features"` for anchors and keep `href="/reviews"` for Reviews. Keep the existing translation keys where present (`reviewsTitle`); add literal labels for the two new anchors or new `landing.nav.*` keys (see Task 13).

- [ ] **Step 3: Add a scroll-state border/background.** In the component body add:

```tsx
const [scrolled, setScrolled] = useState(false);
useEffect(() => {
  const onScroll = () => setScrolled(window.scrollY > 12);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}, []);
```

Apply to the AppBar/nav root: add `className`/`sx` so the bottom border uses `var(--hairline)` only when `scrolled`, and the background uses the existing `--nav-bar-bg-color` with `backdrop-filter: blur(16px)`.

- [ ] **Step 4: Verify the mobile menu** (`anchorElNav` / `Menu`) still opens and its items route to the same targets.

- [ ] **Step 5: Lint + format**

Run: `npx biome lint src/components/landing/LandingBar.tsx && npx biome format src/components/landing/LandingBar.tsx`
Expected: no errors.

- [ ] **Step 6: Browser check**

Run `npm run dev`. Verify: nav is fixed/glass; border appears after scrolling; `How it works`/`Features` smooth-scroll to sections (heading clears the nav); `Reviews` navigates to `/reviews`; theme switcher toggles; mobile menu opens and links work.

- [ ] **Step 7: Commit**

```bash
git add src/components/landing/LandingBar.tsx
git commit -m "feat(landing): nav anchors, reviews route and scroll state"
```

---

## Task 12: Compose page + update barrel + delete LandingSections

**Files:**
- Modify (rewrite): `src/app/(landing)/page.tsx`
- Modify: `src/app/(landing)/components/index.ts`
- Delete: `src/app/(landing)/components/LandingSections.tsx`

**Interfaces:**
- Consumes: all section components from Tasks 3–10.

- [ ] **Step 1: Update `index.ts`** to export the new components and drop `LandingSections`:

```ts
export { AppLink } from "./AppLink";
export { Companies } from "./Companies";
export { CtaBand } from "./CtaBand";
export { Features } from "./Features";
export { Hero } from "./Hero";
export { HowItWorks } from "./HowItWorks";
export { Marquee } from "./Marquee";
export { Stats } from "./Stats";
export { Testimonials } from "./Testimonials";
```

- [ ] **Step 2: Rewrite `page.tsx`**

```tsx
import { Metadata } from "next";

import {
  Companies,
  CtaBand,
  Features,
  Hero,
  HowItWorks,
  Marquee,
  Stats,
  Testimonials,
} from "@/app/(landing)/components";

export const metadata: Metadata = {
  title: "Cinematik — Movie night, decided",
};

const Home = () => (
  <>
    <Hero />
    <Marquee />
    <HowItWorks />
    <Features />
    <Stats />
    <Testimonials />
    <Companies />
    <CtaBand />
  </>
);

export default Home;
```

- [ ] **Step 3: Delete `LandingSections.tsx`**

Run: `git rm "src/app/(landing)/components/LandingSections.tsx"`

- [ ] **Step 4: Handle the Marquee full-bleed width.** The `(landing)/layout.tsx` wraps `<main>` in horizontal padding, so the marquee will be inset. Acceptable for v1 (inset marquee). If full-bleed is desired, that is a follow-up layout change — do **not** modify the shared layout in this task.

- [ ] **Step 5: Lint + format + build**

Run: `npx biome lint "src/app/(landing)/page.tsx" "src/app/(landing)/components/index.ts" && npx biome format "src/app/(landing)/page.tsx" "src/app/(landing)/components/index.ts" && npm run build`
Expected: build succeeds, no references to deleted `LandingSections`.

- [ ] **Step 6: Commit**

```bash
git add -A "src/app/(landing)"
git commit -m "feat(landing): compose redesigned landing page"
```

---

## Task 13: i18n marketing keys

**Files:**
- Modify: next-intl message catalogs (locate with the command below).

**Interfaces:**
- Produces: `landing.hero.*` (and optionally `landing.nav.*`) keys consumed by `Hero.tsx` (Task 4) and `LandingBar.tsx` (Task 11).

- [ ] **Step 1: Locate the catalogs**

Run: `ls src/i18n && grep -rl "\"landing\"" src/i18n messages 2>/dev/null`
Expected: find the JSON (or TS) message files and the existing `landing.home.*` shape.

- [ ] **Step 2: Add `landing.hero` keys** to each locale catalog, e.g. (English):

```json
"hero": {
  "eyebrow": "Watch together, decide faster",
  "titleLine1": "Stop scrolling.",
  "titleLine2": "Start watching.",
  "subtitle": "Invite your partner, swipe the same deck at the same time, and the moment you both like a title — it's a match. Movie night, settled in under two minutes."
}
```

Add the same keys (translated) to every other locale present. If only English exists, add English only.

- [ ] **Step 3: Wire any hardcoded nav labels** added in Task 11 to `landing.nav.howItWorks` / `landing.nav.features` if you chose to translate them; otherwise leave the literals. Keep consistent with existing catalog style.

- [ ] **Step 4: Build to verify keys resolve**

Run: `npm run build`
Expected: no `next-intl` missing-message errors for `landing.hero.*`.

- [ ] **Step 5: Commit**

```bash
git add src/i18n messages
git commit -m "chore(i18n): add landing hero marketing strings"
```

---

## Task 14: Full-page verification + reduced-motion pass

**Files:** none (verification only; small fixes committed if needed).

- [ ] **Step 1: Build**

Run: `npm run build`
Expected: success.

- [ ] **Step 2: Behavioral check (Playwright MCP or manual)** on `npm run dev`, `/`:
  - Loads dark by default; theme switcher toggles to light and back; both legible.
  - Hero deck auto-swipes and reaches a match state.
  - Marquee scrolls seamlessly.
  - How-it-works phone pins and morphs across the three steps.
  - Features/testimonials reveal on scroll with stagger; feature hover lifts.
  - Stats count up when scrolled into view.
  - CTA routes to `/sign-up`; `Reviews` routes to `/reviews`; anchors scroll with correct offset.
  - Mobile (≤820px): hamburger menu works; phone renders static; grids stack.

- [ ] **Step 3: Reduced-motion check**

Enable OS "Reduce motion", reload `/`. Expected: reveals show final state immediately, deck is a static stack, phone float/marquee paused, parallax off, stats show final values. Fix any component that still animates by confirming it consumes `useLandingReducedMotion`.

- [ ] **Step 4: Lint/format the whole landing dir**

Run: `npx biome lint "src/app/(landing)" src/components/landing && npx biome format "src/app/(landing)" src/components/landing`
Expected: clean.

- [ ] **Step 5: Final commit (if any fixes)**

```bash
git add -A
git commit -m "fix(landing): reduced-motion and verification polish"
```

---

## Self-Review

**Spec coverage:**
- §3.1 Nav → Task 11. §3.2 Hero/deck → Tasks 3–4. §3.3 Marquee → Task 5. §3.4 How-it-works pinned → Tasks 6–7. §3.5 Features → Task 8. §3.6 Stats → Task 9. §3.7 Testimonials → Task 8. §3.8 Studios → Task 10. §3.9 CTA → Task 8. §3.10 Footer → unchanged (existing `Footer`, no task needed; picks up token styling automatically).
- §4 Component breakdown → Tasks 1–10, 12 (all listed components created; `Reveal`/`motion`/`posters` primitives in Tasks 1–2).
- §5 Motion (reveals, deck, pinned, parallax*, count-ups, reduced-motion) → Tasks 1,3,7,9,14. *Parallax on hero mesh is optional polish; the mesh blobs are static in Task 4. If parallax is wanted, add `useScroll`/`useTransform` to `Hero`'s mesh divs — noted as a follow-up, not a required task, to avoid over-animating.
- §6 i18n → Task 13. §7 Routing → Tasks 4, 8, 11. §8 assets now/later → placeholders in Tasks 2, 6. §9 success criteria → Task 14.

**Placeholder scan:** No "TBD"/"handle edge cases"/"similar to". Each code step has real content. Task 6 Step 2 intentionally removes illustrative scaffolding.

**Type consistency:** `Poster` type + `POSTERS` (Task 2) consumed by `PosterCard`, `SwipeDeck`. `PhoneMock` prop `active: 0|1|2` produced in Task 6, consumed in Task 7. `Reveal` props `{children, delay, y, className}` (Task 1) used consistently in Tasks 4,7,8. `useLandingReducedMotion` (Task 1) used in Tasks 3,6,9. Token classes verified against current `LandingSections.tsx` usage (`bg-surface`, `border-hairline`, `text-foreground`, `text-muted-foreground`, `font-technovier`, `text-rating-star`, `bg-bg-icon`, `text-link`/`text-primary`, and arbitrary radius/shadow utilities on the `--radius-lg` / `--shadow-lg` tokens); Task 3 Step 3 flags the two tokens (`--surface-solid`, `--gold`) to confirm before use.

**Known follow-ups (out of scope, intentionally deferred):** real TMDB posters, real app screenshots in `PhoneMock`, optional hero parallax, optional full-bleed marquee, real testimonials from reviews data.
