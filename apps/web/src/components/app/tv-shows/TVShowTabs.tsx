"use client";

import { useTranslations } from "next-intl";

import { Cast } from "@/components/app/Cast";
import { GenericTabs } from "@/components/app/GenericTabs";
import ReviewList from "@/components/app/ReviewList";
import { SimilarTVShows } from "@/components/app/tv-shows/SimilarTVShows";

interface TVShowTabsProps {
  tvShowId: string;
}

export const TVShowTabs = ({ tvShowId }: TVShowTabsProps) => {
  const t = useTranslations("app.tvShowInfo.tabs");

  const tabs = [
    {
      label: t("cast"),
      content: <Cast movieId={tvShowId} isTVShow />,
    },
    {
      label: t("reviews"),
      content: <ReviewList movieId={tvShowId} isTVShow />,
    },
    {
      label: t("similarTVShows"),
      content: <SimilarTVShows tvShowId={tvShowId} />,
    },
  ];

  return <GenericTabs tabs={tabs} ariaLabel="tv show info tabs" />;
};
