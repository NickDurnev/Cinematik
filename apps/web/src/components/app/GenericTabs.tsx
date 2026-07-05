"use client";

import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import { useTheme } from "@mui/material/styles";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import useMediaQuery from "@mui/material/useMediaQuery";
import { AnimatePresence, motion } from "framer-motion";
import * as React from "react";

import { DUR, EASE, useMotionSafe } from "@/utils/motion";

interface TabConfig {
  label: string;
  content: React.ReactNode;
}

interface GenericTabsProps {
  tabs: TabConfig[];
  ariaLabel: string;
  centered?: boolean;
}

const getTabStyles = (theme: Theme) => ({
  fontSize: "1.5rem",
  fontWeight: "semibold",
  width: "25%",
  [theme.breakpoints.down("md")]: {
    width: "33.333%",
    minWidth: 0,
  },
  color: "var(--foreground)",
  "&:hover": {
    color: "var(--primary)",
  },
  "&.Mui-selected": {
    color: "var(--primary)",
  },
  "&.Mui-selected:hover": {
    color: "var(--primary)",
  },
  "&.Mui-selected:focus-within:focus-within:focus-within:hover": {
    color: "var(--primary)",
  },
});

const SWIPE_THRESHOLD = 60;

export const GenericTabs = ({
  tabs,
  ariaLabel,
  centered = true,
}: GenericTabsProps) => {
  const theme = useTheme();
  const isTabletUp = useMediaQuery(theme.breakpoints.up("md"));
  const { reduce } = useMotionSafe();
  const [value, setValue] = React.useState(0);
  const [direction, setDirection] = React.useState(0);
  const tabStyles = React.useMemo(() => getTabStyles(theme), [theme]);

  const goTo = (next: number) => {
    if (next < 0 || next >= tabs.length || next === value) {
      return;
    }
    setDirection(next > value ? 1 : -1);
    setValue(next);
  };

  const handleChange = (_event: React.SyntheticEvent, newValue: number) => {
    goTo(newValue);
  };

  // Mobile-only drag between panels; disabled on desktop and reduced motion.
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
    <Box sx={{ width: "100%" }}>
      <Box
        sx={{
          borderBottom: 1,
          borderColor: "var(--primary)",
          color: "var(--foreground)",
        }}
      >
        <Tabs
          value={value}
          onChange={handleChange}
          aria-label={ariaLabel}
          centered={centered ? isTabletUp : false}
          sx={{
            "& .MuiTabs-indicator": {
              backgroundColor: "var(--primary)",
            },
          }}
        >
          {tabs.map((tab, index) => (
            <Tab
              key={index}
              label={tab.label}
              sx={tabStyles}
              id={`simple-tab-${index}`}
              aria-controls={`simple-tabpanel-${index}`}
            />
          ))}
        </Tabs>
      </Box>

      <div className="relative overflow-hidden">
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
            id={`simple-tabpanel-${value}`}
            aria-labelledby={`simple-tab-${value}`}
          >
            <Box sx={{ p: 3 }}>{tabs[value].content}</Box>
          </motion.div>
        </AnimatePresence>
      </div>
    </Box>
  );
};
