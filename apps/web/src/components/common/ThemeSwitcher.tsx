"use client";

import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Button } from "../common";

export const ThemeSwitcher = () => {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  /** 32px glyph in 44×44 (6px padding each side); reads larger than raw fontSize 28 + fat icon whitespace. */
  const iconSize = 32;

  const changeTheme = () => {
    theme === "dark" ? setTheme("light") : setTheme("dark");
  };

  useEffect(() => {
    setMounted(true);
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme) {
      setTheme(savedTheme);
    }
  }, [setTheme]);

  // Prevents hydration mismatch
  if (!mounted) {
    return null;
  }

  return (
    <Button
      isIconButton={true}
      aria-label="theme-switcher"
      onClick={changeTheme}
    >
      {theme === "dark" ? (
        <DarkModeIcon sx={{ fontSize: iconSize }} />
      ) : (
        <LightModeIcon sx={{ fontSize: iconSize }} />
      )}
    </Button>
  );
};
