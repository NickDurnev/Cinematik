import MovieRoundedIcon from "@mui/icons-material/MovieRounded";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StarIcon from "@mui/icons-material/Star";
import { Rating } from "@mui/material";
import { useMemo } from "react";

import { Show } from "@/components/common";
import { useMovieGenres, useTVShowGenres } from "@/hooks/stores";
import { cn } from "@/libs/tailwind-merge";
import { IGenre } from "@/types/general";
import { IMovie } from "@/types/movie";
import { ITVShow } from "@/types/tv-show";

/** The fields of a title that the card shows. */
type ContentCardData = (Pick<IMovie, "title"> | Pick<ITVShow, "name">) &
  Pick<IMovie, "poster_path" | "vote_average"> &
  Partial<Pick<IMovie, "genre_ids">>;

interface IProps {
  data: ContentCardData;
  /** The genre to show. Without it, the card looks up its first `genre_ids` entry. */
  genre?: IGenre;
  /**
   * "bar" (default) — frosted nav-bar strip used across grids.
   * "gradient" — dark bottom gradient (Tinder-style) so the title sits over the
   *   poster without a translucent block covering it; used by the swipe deck.
   */
  metaStyle?: "bar" | "gradient";
}

export const ContentCard = ({ data, genre, metaStyle = "bar" }: IProps) => {
  const isGradientMeta = metaStyle === "gradient";
  const movieGenres = useMovieGenres();
  const tvShowGenres = useTVShowGenres();
  const isMovie = "title" in data;
  const title = isMovie ? data.title : data.name;

  const contentGenre = useMemo<IGenre | null>(() => {
    if (genre) {
      return genre;
    }
    const firstGenreId = data.genre_ids?.[0];
    if (!firstGenreId) {
      return null;
    }
    const list = isMovie ? movieGenres : tvShowGenres;
    if (!list?.length) {
      return null;
    }
    return list.find(({ id }) => Number(id) === firstGenreId) ?? null;
  }, [genre, data.genre_ids, isMovie, movieGenres, tvShowGenres]);

  return (
    <div
      className={cn(
        "group hover:-translate-y-1.5 mx-auto h-[465px] w-full max-w-[310px] overflow-hidden rounded-[var(--radius-lg)] text-link shadow-[var(--shadow-sm)] transition-[transform,box-shadow] duration-[var(--hover-transition)] ease-[var(--hover-time-function)] hover:shadow-[var(--shadow-lg)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        !data.poster_path ? "bg-card-placeholder" : "",
      )}
    >
      <div className="relative h-full">
        <Show when={contentGenre?.name}>
          <span className="absolute top-2.5 left-2.5 z-[2] rounded-[var(--radius-sm)] bg-black/65 px-2 py-1 font-medium text-sm text-white leading-4 backdrop-blur-sm">
            {contentGenre?.name}
          </span>
        </Show>

        <Show
          when={data.poster_path}
          fallback={
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-card-placeholder text-white/60">
              <MovieRoundedIcon style={{ fontSize: 64 }} />
            </div>
          }
        >
          <img
            src={`https://image.tmdb.org/t/p/w400${data.poster_path}`}
            alt={title}
            className="h-full w-full rounded-t-[var(--radius-lg)] bg-gradient-to-b from-transparent to-black/75 object-cover transition-transform duration-[var(--hover-transition)] ease-[var(--hover-time-function)] group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
          />
        </Show>

        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center bg-black/25 opacity-0 backdrop-blur-[1px] transition-opacity duration-[var(--hover-transition)] ease-[var(--hover-time-function)] group-hover:opacity-100 motion-reduce:transition-none"
        >
          <span className="flex h-14 w-14 scale-90 items-center justify-center rounded-full bg-surface-solid text-foreground shadow-[var(--shadow-sm)] transition-transform duration-[var(--hover-transition)] group-hover:scale-100">
            <PlayArrowIcon fontSize="inherit" style={{ fontSize: 30 }} />
          </span>
        </div>

        <div
          className={cn(
            "absolute right-0 bottom-0 left-0 z-[2] flex w-full flex-col items-start rounded-b-[var(--radius-lg)] text-start",
            isGradientMeta
              ? "h-[130px] justify-end gap-1.5 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-4"
              : "h-[90px] justify-between bg-nav-bar-bg p-3 pt-2.5 backdrop-blur-md",
          )}
        >
          <p
            className={cn(
              "line-clamp-2 whitespace-normal break-words font-medium text-base leading-tight md:font-normal md:text-lg",
              isGradientMeta && "text-lg text-white leading-5 drop-shadow",
            )}
          >
            {title}
          </p>

          <Show when={data.vote_average > 0}>
            <Rating
              name="read-only"
              value={Number(data.vote_average.toFixed(1)) / 2}
              readOnly
              precision={0.5}
              icon={
                <StarIcon
                  fontSize="inherit"
                  style={{
                    width: "18px",
                    height: "18px",
                    stroke: "var(--rating-star)",
                  }}
                />
              }
              emptyIcon={
                <StarIcon
                  fontSize="inherit"
                  style={{
                    width: "18px",
                    height: "18px",
                    stroke: "var(--rating-star)",
                  }}
                />
              }
            />
          </Show>
        </div>
      </div>
    </div>
  );
};
