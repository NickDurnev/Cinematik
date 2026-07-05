import type { Variants } from "framer-motion";

import { DUR, EASE } from "./motion";

/**
 * Per-item reveal (used by Notify). Prefer `staggerContainer` + `staggerItem`
 * for lists — this stays for callers that pass an explicit delay.
 */
export const itemVariants = (custom = 0) => ({
  open: { opacity: 1, y: 0, transition: { delay: custom + 0.2, ease: EASE } },
  closed: { opacity: 0, y: "50%" },
  exit: {
    opacity: 0,
    y: 0,
    transition: { duration: DUR.base, delay: custom + 0.2 },
  },
});

export const modalVariants: Variants = {
  open: {
    opacity: 1,
    scale: 1,
    x: "-50%",
    y: "-50%",
    transition: { duration: DUR.base, ease: EASE },
  },
  closed: { opacity: 0, scale: 0.7, x: "-50%", y: "-50%" },
};

/**
 * Page transition. Previously a no-op (y:0→0, opacity only); now a subtle
 * fade + rise with the shared easing/duration.
 */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE } },
  exit: { opacity: 0, y: 8, transition: { duration: DUR.fast, ease: EASE } },
};

/**
 * Directional route slide. Lightened from full-viewport (±100vw) to a subtle
 * ±24px shift so it reads as a nudge, not a whole-screen throw.
 */
export const sliderVariants: Variants = {
  initial: (direction: "forward" | "backward") => ({
    x: direction === "forward" ? 24 : -24,
    opacity: 0,
  }),
  animate: {
    x: 0,
    opacity: 1,
    transition: { duration: DUR.base, ease: EASE },
  },
  exit: (direction: "forward" | "backward") => ({
    x: direction === "forward" ? -24 : 24,
    opacity: 0,
    transition: { duration: DUR.fast, ease: EASE },
  }),
};

/**
 * Card reveal. Softened from scale 0.5 (very poppy) to 0.96 with a rise, so
 * grids of cards animate in calmly.
 */
export const cardVariants: Variants = {
  open: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: DUR.base, ease: EASE },
  },
  closed: { opacity: 0, scale: 0.96, y: 12 },
};

export const pageInfoVariants: Variants = {
  open: { opacity: 1, transition: { duration: DUR.base, ease: EASE } },
  closed: { opacity: 0 },
};

/**
 * Container + child pair for staggered list reveals. Replaces per-item magic
 * delays: wrap a list in `staggerContainer` and give each child `staggerItem`.
 *
 *   <motion.ul variants={staggerContainer} initial="hidden" animate="show">
 *     {items.map(i => <motion.li variants={staggerItem} key={i.id} />)}
 *   </motion.ul>
 */
export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.05, delayChildren: 0.05 },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE } },
};
