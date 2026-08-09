"use client";

import { useTranslations } from "next-intl";

import { AppLink } from "@/app/(landing)/components";

import { SwipeDeck } from "./SwipeDeck";

/** Hero: thesis headline + CTAs on the left, animated swipe deck on the right,
 *  over ambient mesh blobs. */
export const Hero = () => {
  const t = useTranslations("landing.hero");

  return (
    <header
      id="top"
      className="-translate-x-1/2 relative left-1/2 w-screen overflow-hidden pt-6"
    >
      <div className="landing-mesh landing-mesh-a" />
      <div className="landing-mesh landing-mesh-b" />

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-66px)] max-w-[1560px] grid-cols-1 items-center gap-12 laptopM:px-16 px-6 tablet:px-10 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
        <div className="text-center lg:text-left">
          <span className="inline-flex items-center gap-2 font-bold text-[0.78rem] text-primary uppercase tracking-[0.22em]">
            <span className="inline-block h-0.5 w-6 bg-rating-star" />
            {t("eyebrow")}
          </span>
          <h1 className="mt-5 text-balance font-technovier text-[clamp(2.7rem,7vw,5.4rem)] text-foreground uppercase leading-[0.96] tracking-wide">
            {t("titleLine1")}
            <br />
            <span className="text-rating-star">{t("titleLine2")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[34ch] text-lg text-muted-foreground leading-relaxed lg:mx-0">
            {t("subtitle")}
          </p>
          <div className="mt-9">
            <AppLink />
          </div>
        </div>

        <div className="relative z-20">
          <SwipeDeck />
        </div>
      </div>
    </header>
  );
};
