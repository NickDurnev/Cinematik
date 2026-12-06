"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

export const AppRouteMotion = ({ children }: Props) => {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.28, ease: [0.25, 0.1, 0.25, 1] as const };

  const initial = reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 };
  const animate = { opacity: 1, y: 0 };
  const exit = reduceMotion ? { opacity: 1 } : { opacity: 0, y: -10 };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial={initial}
        animate={animate}
        exit={exit}
        transition={transition}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};
