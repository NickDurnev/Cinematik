"use client";

import { useTranslations } from "next-intl";

import { Cast } from "@/components/app/Cast";
import { GenericTabs } from "@/components/app/GenericTabs";
import { SimilarMovies } from "@/components/app/movies/SimilarMovies";
import ReviewList from "@/components/app/ReviewList";
import { Show } from "@/components/common";
import { IMovie } from "@/types/movie";

interface MovieTabsProps {
  movieId: string;
  movieData: IMovie;
}

export const MovieTabs = ({ movieId, movieData }: MovieTabsProps) => {
  const t = useTranslations("app.movieInfo");
  const { overview, release_date, runtime, budget } = movieData;

  const details: { label: string; value: string }[] = [
    { label: t("releaseDate"), value: release_date },
    ...(runtime
      ? [{ label: t("runtime"), value: `${runtime} ${t("minutes")}` }]
      : []),
    ...(budget ? [{ label: t("budget"), value: `${budget} $` }] : []),
  ];

  const tabs = [
    {
      label: t("tabs.overview"),
      content: (
        <p className="max-w-3xl whitespace-pre-line text-foreground text-lg leading-relaxed">
          {overview}
        </p>
      ),
    },
    {
      label: t("tabs.details"),
      content: (
        <div className="grid laptop:grid-cols-3 gap-4 sm:grid-cols-2">
          {details.map(item => (
            <div
              key={item.label}
              className="rounded-[var(--radius-md)] border border-hairline bg-surface-solid p-4"
            >
              <div className="text-muted-foreground text-xs">{item.label}</div>
              <div className="mt-1 font-semibold text-foreground">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      ),
    },
    {
      label: t("tabs.reviews"),
      content: <ReviewList movieId={movieId} />,
    },
  ];

  return (
    <div className="mt-10 space-y-12">
      {/* Cast */}
      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-technovier text-2xl text-foreground">
            {t("tabs.cast")}
          </h2>
          <span className="text-muted-foreground text-sm">
            {t("topBilled")}
          </span>
        </div>
        <Cast movieId={movieId} />
      </section>

      {/* More about this film */}
      <section>
        <h2 className="mb-5 font-technovier text-2xl text-foreground">
          {t("moreAbout")}
        </h2>
        <GenericTabs tabs={tabs} ariaLabel="movie info tabs" />
      </section>

      {/* More like this */}
      <Show when={movieId}>
        <section>
          <h2 className="mb-5 font-technovier text-2xl text-foreground">
            {t("moreLikeThis")}
          </h2>
          <SimilarMovies movieId={movieId} />
        </section>
      </Show>
    </div>
  );
};
