"use client";

import { useTranslations } from "next-intl";

import { Cast } from "@/components/app/Cast";
import { GenericTabs } from "@/components/app/GenericTabs";
import { SimilarMovies } from "@/components/app/movies/SimilarMovies";
import ReviewList from "@/components/app/ReviewList";

interface MovieTabsProps {
  movieId: string;
}

export const MovieTabs = ({ movieId }: MovieTabsProps) => {
  const t = useTranslations("app.movieInfo.tabs");

  const tabs = [
    {
      label: t("cast"),
      content: <Cast movieId={movieId} />,
    },
    {
      label: t("reviews"),
      content: <ReviewList movieId={movieId} />,
    },
    {
      label: t("similarMovies"),
      content: <SimilarMovies movieId={movieId} />,
    },
  ];

  return <GenericTabs tabs={tabs} ariaLabel="movie info tabs" />;
};
