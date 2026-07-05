"use client";

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { cn } from "@/libs/tailwind-merge";
import { SPRING, useMotionSafe } from "@/utils/motion";

import { CustomLink } from "../common";
import {
  HomeIcon,
  MovieIcon,
  PairsIcon,
  StarIcon,
  WatchedIcon,
} from "../icons";

const Navigation = () => {
  const pathname = usePathname();
  const t = useTranslations("app.navigation");
  const { reduce } = useMotionSafe();

  const navItems = useMemo(
    () => [
      { href: "/app/home", icon: HomeIcon, label: t("home") },
      { href: "/movies", icon: MovieIcon, label: t("movies") },
      { href: "/app/pairs", icon: PairsIcon, label: t("pairs") },
      { href: "/favorites", icon: StarIcon, label: t("favorites") },
      { href: "/watched", icon: WatchedIcon, label: t("watched") },
    ],
    [t],
  );

  const pillTransition = reduce ? { duration: 0 } : SPRING;

  return (
    <nav className="mt-0 tablet:mt-[125px] flex h-auto tablet:flex-col items-center tablet:justify-start justify-around tablet:gap-1.5">
      {navItems.map(({ href, icon: Icon, label }) => {
        const isActive = pathname === href;

        return (
          <CustomLink key={href} href={href} passHref>
            <motion.div
              whileTap={{ scale: reduce ? 1 : 0.9 }}
              aria-label={label}
              className={cn(
                "group relative mx-auto flex h-11 tablet:h-[52px] tablet:w-[52px] w-14 cursor-pointer items-center justify-center rounded-2xl transition-colors duration-300",
                isActive
                  ? "text-link"
                  : "text-foreground/70 hover:bg-list-item-bcg hover:text-foreground",
              )}
            >
              {isActive && (
                <>
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={pillTransition}
                    className="absolute inset-0 rounded-2xl bg-bg-icon"
                  />
                  <motion.span
                    layoutId="nav-active-bar"
                    transition={pillTransition}
                    className="-translate-x-1/2 tablet:-translate-y-1/2 absolute tablet:top-1/2 top-[-6px] left-1/2 tablet:left-[-12px] h-[3px] tablet:h-[26px] tablet:w-[3px] w-[26px] tablet:translate-x-0 rounded-full bg-link"
                  />
                </>
              )}
              <span className="relative z-10 flex h-[45%] tablet:h-[44%] tablet:w-[44%] w-[45%] items-center justify-center">
                <Icon className="h-full w-full" />
              </span>
              {/* Desktop hover tooltip */}
              <span className="-translate-x-1 pointer-events-none absolute left-[60px] z-20 tablet:block hidden whitespace-nowrap rounded-lg bg-foreground px-2 py-1 font-semibold text-background text-xs opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100">
                {label}
              </span>
            </motion.div>
          </CustomLink>
        );
      })}
    </nav>
  );
};

export default Navigation;
