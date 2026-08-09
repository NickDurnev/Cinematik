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
export const Reveal = ({
  children,
  delay = 0,
  y = 34,
  className,
}: RevealProps) => {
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
