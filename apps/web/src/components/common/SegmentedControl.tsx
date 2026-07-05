"use client";

import { motion } from "framer-motion";
import { useId } from "react";

import { cn } from "@/libs/tailwind-merge";
import { SPRING_SNAPPY, useMotionSafe } from "@/utils/motion";

export interface SegmentOption<T extends string> {
  label: string;
  value: T;
}

interface Props<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Pill segmented toggle with a sliding thumb (Framer `layoutId`). Used for the
 * Movies/TV content switch and any 2–3 way choice. Falls back to an instant
 * thumb when the user prefers reduced motion.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: Props<T>) {
  const groupId = useId();
  const { reduce } = useMotionSafe();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex gap-0.5 rounded-full bg-list-item-bcg p-1",
        className,
      )}
    >
      {options.map(opt => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative whitespace-nowrap rounded-full px-4 py-1.5 font-semibold text-sm transition-colors duration-[var(--hover-transition)]",
              selected
                ? "text-white"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {selected && (
              <motion.span
                layoutId={`segmented-${groupId}`}
                transition={reduce ? { duration: 0 } : SPRING_SNAPPY}
                className="absolute inset-0 rounded-full bg-primary shadow-[var(--shadow-sm)]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
