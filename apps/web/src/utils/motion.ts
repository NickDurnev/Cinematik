import {
  type Transition,
  useReducedMotion,
  type Variants,
} from "framer-motion";

/**
 * Shared motion tokens — kept in lockstep with the CSS custom properties in
 * `globals.css` (`--hover-transition`, `--hover-time-function`,
 * `--animation-duration`) so Framer Motion and CSS transitions feel like one
 * system. Import these instead of hard-coding durations/easings per component.
 */

/** cubic-bezier(0.4, 0, 0.2, 1) — matches `--hover-time-function`. */
export const EASE = [0.4, 0, 0.2, 1] as const;

/** Seconds. `base` == `--hover-transition` (280ms), `slow` == `--animation-duration` (500ms). */
export const DUR = {
  fast: 0.18,
  base: 0.28,
  slow: 0.5,
} as const;

/** Default spring for drawers, swipe fly-outs, layout transitions. */
export const SPRING: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 30,
  mass: 0.9,
};

/** Snappier spring for small press/hover interactions. */
export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 32,
};

/**
 * Returns motion helpers that collapse to instant/zeroed values when the user
 * prefers reduced motion. Use in components instead of reading
 * `useReducedMotion` directly, so the whole app degrades consistently.
 *
 *   const { safe, transition } = useMotionSafe();
 *   <motion.div variants={safe(cardVariants)} transition={transition(DUR.base)} />
 */
export function useMotionSafe() {
  const reduce = useReducedMotion();

  /** Strip transforms from a variants map when reduced (keeps opacity fades). */
  const safe = (variants: Variants): Variants => {
    if (!reduce) {
      return variants;
    }
    const MOTION_KEYS = new Set(["x", "y", "scale", "rotate"]);
    const flattened: Variants = {};
    for (const key of Object.keys(variants)) {
      const v = variants[key];
      if (typeof v === "function") {
        flattened[key] = v;
        continue;
      }
      const entry: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        if (!MOTION_KEYS.has(k)) {
          entry[k] = val;
        }
      }
      flattened[key] = entry as (typeof variants)[string];
    }
    return flattened;
  };

  const transition = (duration: number = DUR.base): Transition =>
    reduce ? { duration: 0 } : { duration, ease: EASE };

  const spring = (): Transition => (reduce ? { duration: 0 } : SPRING);

  return { reduce: !!reduce, safe, transition, spring };
}
