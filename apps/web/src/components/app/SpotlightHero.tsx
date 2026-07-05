"use client";

import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StarIcon from "@mui/icons-material/Star";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { CustomLink, GenreBanner, Show } from "@/components/common";
import { useMovieGenres, useTVShowGenres } from "@/hooks/stores";
import { useTrendMovies } from "@/services/movies/query-hooks";
import { useTrendTVShows } from "@/services/tv-shows/query-hooks";
import { ContentType, IGenre } from "@/types/general";
import { IMovie } from "@/types/movie";
import { ITVShow } from "@/types/tv-show";

interface Props {
  contentType: ContentType;
}

export const SpotlightHero = ({ contentType }: Props) => {
  const t = useTranslations("app.spotlight");
  const movieGenres = useMovieGenres();
  const tvShowGenres = useTVShowGenres();

  const isMovie = contentType === ContentType.MOVIE;

  const trendMovies = useTrendMovies();
  const trendTVShows = useTrendTVShows();
  const trend = isMovie ? trendMovies : trendTVShows;

  const featured = trend.data?.pages?.[0]?.data?.[0] as
    | IMovie
    | ITVShow
    | undefined;

  const genreName = useMemo<string | null>(() => {
    const firstGenreId = featured?.genre_ids?.[0];
    if (!firstGenreId) {
      return null;
    }
    const list: IGenre[] | null = isMovie ? movieGenres : tvShowGenres;
    return list?.find(({ id }) => Number(id) === firstGenreId)?.name ?? null;
  }, [featured?.genre_ids, isMovie, movieGenres, tvShowGenres]);

  if (!featured) {
    return null;
  }

  const title = "title" in featured ? featured.title : featured.name;
  const date =
    "release_date" in featured
      ? featured.release_date
      : featured.first_air_date;
  const href = `/app/${isMovie ? "movies" : "tv-shows"}/${featured.id}`;

  return (
    <section className="rise relative mb-8 flex min-h-[300px] items-end overflow-hidden rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] xl:min-h-[380px]">
      <GenreBanner genre={genreName} seed={featured.id} fill />
      <div
        aria-hidden
        className="absolute inset-0 z-[1]"
        style={{
          background:
            "linear-gradient(0deg, rgba(6,9,20,0.85) 0%, rgba(6,9,20,0.25) 60%, rgba(6,9,20,0.1) 100%), linear-gradient(90deg, rgba(6,9,20,0.8) 0%, transparent 65%)",
        }}
      />

      <div className="relative z-[2] max-w-2xl p-6 tablet:p-10 text-white">
        <p className="mb-2 font-technovier text-white/80 text-xs uppercase tracking-[0.2em]">
          {t("featured")}
        </p>
        <h2 className="font-technovier text-[clamp(1.8rem,4vw,3rem)] text-white! leading-[1.05]">
          {title}
        </h2>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/90">
          <Show when={featured.vote_average > 0}>
            <span className="inline-flex items-center gap-1 font-bold text-rating-star">
              <StarIcon style={{ fontSize: 18 }} />
              {featured.vote_average.toFixed(1)}
            </span>
            <span className="opacity-50">·</span>
          </Show>
          <Show when={date}>
            <span>{date?.slice(0, 4)}</span>
          </Show>
          <Show when={genreName}>
            <span className="opacity-50">·</span>
            <span>{genreName}</span>
          </Show>
        </div>

        <Show when={featured.overview}>
          <p className="mt-3 line-clamp-2 max-w-xl text-white/80">
            {featured.overview}
          </p>
        </Show>

        <CustomLink
          href={href}
          className="motion-safe:hover:-translate-y-0.5 mt-5 inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-primary px-5 py-2.5 font-semibold text-white shadow-[var(--shadow-sm)] transition-[background-color,transform] duration-[var(--hover-transition)] ease-[var(--hover-time-function)] hover:bg-bg-element-hover"
        >
          <PlayArrowIcon style={{ fontSize: 20 }} />
          {t("viewDetails")}
        </CustomLink>
      </div>
    </section>
  );
};
