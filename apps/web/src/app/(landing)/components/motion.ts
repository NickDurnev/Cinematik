"use client";

import { useReducedMotion } from "framer-motion";

/** Shared ease for landing reveals/transitions. */
export const EASE_OUT: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

/** True when the user prefers reduced motion (SSR-safe: false until mounted). */
export function useLandingReducedMotion(): boolean {
  return useReducedMotion() ?? false;
}
