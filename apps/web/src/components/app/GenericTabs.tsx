"use client";

import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { AnimatePresence, motion } from "framer-motion";
import * as React from "react";

import { cn } from "@/libs/tailwind-merge";
import { DUR, EASE, SPRING_SNAPPY, useMotionSafe } from "@/utils/motion";

interface TabConfig {
  label: string;
  content: React.ReactNode;
}

interface GenericTabsProps {
  tabs: TabConfig[];
  ariaLabel: string;
  /** Kept for API compatibility; the pill bar is left-aligned. */
  centered?: boolean;
}

const SWIPE_THRESHOLD = 60;

export const GenericTabs = ({ tabs, ariaLabel }: GenericTabsProps) => {
  const theme = useTheme();
  const isTabletUp = useMediaQuery(theme.breakpoints.up("md"));
  const { reduce } = useMotionSafe();
  const groupId = React.useId();
  const [value, setValue] = React.useState(0);
  const [direction, setDirection] = React.useState(0);

  const goTo = (next: number) => {
    if (next < 0 || next >= tabs.length || next === value) {
      return;
    }
    setDirection(next > value ? 1 : -1);
    setValue(next);
  };

  const canSwipe = !isTabletUp && !reduce;

  const panelVariants = {
    enter: (dir: number) => ({
      x: reduce ? 0 : dir > 0 ? 48 : -48,
      opacity: 0,
    }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: reduce ? 0 : dir > 0 ? -48 : 48, opacity: 0 }),
  };

  return (
    <div className="w-full">
      {/* Pill tab bar */}
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="inline-flex flex-wrap gap-1 rounded-full bg-list-item-bcg p-1"
      >
        {tabs.map((tab, index) => {
          const selected = index === value;
          return (
            <button
              type="button"
              key={index}
              role="tab"
              aria-selected={selected}
              id={`tab-${groupId}-${index}`}
              aria-controls={`tabpanel-${groupId}-${index}`}
              onClick={() => goTo(index)}
              className={cn(
                "relative whitespace-nowrap rounded-full px-5 py-2 font-semibold text-sm transition-colors duration-[var(--hover-transition)]",
                selected
                  ? "text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {selected && (
                <motion.span
                  layoutId={`tab-thumb-${groupId}`}
                  transition={reduce ? { duration: 0 } : SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full bg-primary shadow-[var(--shadow-sm)]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="relative overflow-hidden pt-6">
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.div
            key={value}
            custom={direction}
            variants={panelVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0 : DUR.base, ease: EASE }}
            drag={canSwipe ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.15}
            onDragEnd={(_event, info) => {
              if (info.offset.x < -SWIPE_THRESHOLD) {
                goTo(value + 1);
              } else if (info.offset.x > SWIPE_THRESHOLD) {
                goTo(value - 1);
              }
            }}
            role="tabpanel"
            id={`tabpanel-${groupId}-${value}`}
            aria-labelledby={`tab-${groupId}-${value}`}
          >
            {tabs[value].content}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
