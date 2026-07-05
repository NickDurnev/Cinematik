"use client";

import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import SentimentVeryDissatisfiedIcon from "@mui/icons-material/SentimentVeryDissatisfied";
import StarIcon from "@mui/icons-material/Star";
import TvIcon from "@mui/icons-material/Tv";
import { AnimatePresence } from "framer-motion";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

import { Frame, Notify } from "@/components/app";
import {
  Button,
  CustomLink,
  GenreBanner,
  Modal,
  Show,
} from "@/components/common";
import { useMoviesLibrary } from "@/hooks/stores";
import { cn } from "@/libs/tailwind-merge";
import {
  useAddMovieToLibrary,
  useUpdateLibraryMovie,
} from "@/services/library/query-hooks";
import { useMovieTrailers } from "@/services/movies/query-hooks";
import { CategoryEnum } from "@/types/library";
import { IMovie } from "@/types/movie";

import { ImageWrapper } from "../ImageWrapper";

interface Props {
  movieData: IMovie;
}

// Scrim keeps hero text legible over the genre banner and fades into the page.
const HERO_SCRIM =
  "linear-gradient(0deg, var(--background) 2%, rgba(6,9,20,0.55) 55%, rgba(6,9,20,0.30) 100%), linear-gradient(90deg, rgba(6,9,20,0.75) 0%, rgba(6,9,20,0.12) 70%)";

export const MovieInfo = ({ movieData }: Props) => {
  const t = useTranslations("app.movieInfo");
  const [movieCategory, setMovieCategory] = useState<null | CategoryEnum>(null);
  const [isTrailerModalOpen, setIsTrailerModalOpen] = useState(false);
  const library = useMoviesLibrary();
  const {
    poster_path,
    release_date,
    vote_average,
    title,
    tagline,
    runtime,
    overview,
    budget,
    genres,
    genre_ids,
  } = movieData;

  const isWatched = movieCategory === CategoryEnum.WATCHED;

  const { data: movieTrailers } = useMovieTrailers({
    movieId: movieData.id.toString(),
  });

  const { mutate: addMovieToLibrary, isPending: isAddPending } =
    useAddMovieToLibrary();
  const { mutate: updateLibraryMovie, isPending: isUpdatePending } =
    useUpdateLibraryMovie();

  useEffect(() => {
    if (library.length) {
      const libraryMovie = library.find(
        movie => movie.id === `${movieData.id}`,
      );
      if (libraryMovie) {
        setMovieCategory(libraryMovie.category);
      }
    }
  }, [library, movieData.id]);

  const handleClick = () => {
    if (movieCategory) {
      updateLibraryMovie(
        {
          movie_id: `${movieData.id}`,
          category:
            movieCategory === CategoryEnum.FAVORITES
              ? CategoryEnum.WATCHED
              : CategoryEnum.FAVORITES,
        },
        {
          onError: (error: Error) => {
            toast.error(error?.message);
          },
        },
      );
    } else {
      addMovieToLibrary(
        {
          overview,
          release_date,
          title,
          tagline,
          runtime,
          genres,
          vote_average,
          genre_ids,
          poster_path,
          budget,
          category: CategoryEnum.FAVORITES,
        },
        {
          onError: (error: Error) => {
            toast.error(error?.message);
          },
        },
      );
    }
  };

  return (
    <>
      {/* Cinematic hero */}
      <section className="relative mt-2 overflow-hidden rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)]">
        <GenreBanner genre={genres?.[0]?.name} seed={movieData.id} fill />
        <div
          aria-hidden
          className="absolute inset-0 z-[1]"
          style={{ background: HERO_SCRIM }}
        />

        <div className="relative z-[2] flex tablet:flex-row flex-col tablet:items-end items-center gap-6 tablet:gap-10 p-6 tablet:p-10 tablet:text-left text-center">
          <div
            className={cn(
              "aspect-[2/3] laptopM:w-[260px] tablet:w-[220px] w-[200px] flex-none overflow-hidden rounded-[var(--radius-lg)] border border-white/10 shadow-[var(--shadow-lg)]",
              !poster_path && "bg-card-placeholder",
            )}
          >
            <Show
              when={poster_path}
              fallback={
                <ImageWrapper>
                  <Image
                    src="/icons/Movie404.svg"
                    alt="Movie placeholder"
                    width={120}
                    height={180}
                    className="h-auto w-[120px]"
                  />
                </ImageWrapper>
              }
            >
              <img
                src={`https://image.tmdb.org/t/p/w400${poster_path}`}
                alt={title}
                className="h-full w-full object-cover"
              />
            </Show>
          </div>

          <div className="min-w-0 flex-1 pb-1 text-white">
            <h2 className="font-technovier text-[clamp(1.9rem,4vw,3.2rem)] text-white! leading-[1.05]">
              {title}
            </h2>
            <Show when={tagline}>
              <p className="mt-3 laptop:text-xl text-white/80 italic">
                "{tagline}"
              </p>
            </Show>

            <div className="mt-4 flex flex-wrap items-center tablet:justify-start justify-center gap-x-3 gap-y-1 text-white/90">
              <Show when={vote_average > 0}>
                <span className="inline-flex items-center gap-1 font-bold text-rating-star">
                  <StarIcon style={{ fontSize: 20 }} />
                  {vote_average.toFixed(1)}
                </span>
                <span className="opacity-50">·</span>
              </Show>
              <Show when={release_date}>
                <span>{release_date?.slice(0, 4)}</span>
              </Show>
              <Show when={runtime}>
                <span className="opacity-50">·</span>
                <span>
                  {runtime} {t("minutes")}
                </span>
              </Show>
            </div>

            <div className="mt-6 flex flex-wrap items-center tablet:justify-start justify-center gap-3">
              <Button
                type="button"
                onClick={() => setIsTrailerModalOpen(true)}
                endIcon={<PlayArrowIcon fontSize="inherit" />}
                customVariant="secondary"
                className="font-semibold!"
              >
                {t("watchTrailer")}
              </Button>
              <Show
                when={movieCategory}
                fallback={
                  <Button
                    onClick={handleClick}
                    aria-label="Add to favorites"
                    disabled={isAddPending || isWatched}
                    endIcon={!isAddPending && <StarIcon fontSize="inherit" />}
                    loading={isAddPending}
                    loadingPosition="end"
                    customVariant="ghost"
                    className="text-white!"
                  >
                    {t("addToFavorites")}
                  </Button>
                }
              >
                <Button
                  onClick={handleClick}
                  aria-label="Add to watched"
                  disabled={isUpdatePending || isWatched}
                  endIcon={!isUpdatePending && <TvIcon fontSize="inherit" />}
                  loading={isUpdatePending}
                  loadingPosition="end"
                  customVariant="ghost"
                  className="text-white!"
                >
                  {t("addToWatched")}
                </Button>
              </Show>
            </div>

            <Show when={genres?.length}>
              <ul className="mt-5 flex flex-wrap items-center tablet:justify-start justify-center gap-2">
                {genres?.map(({ id, name }) => (
                  <li key={id}>
                    <CustomLink
                      href={`movies/by_genre=${id}`}
                      className="inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm text-white backdrop-blur-sm transition-colors duration-[var(--hover-transition)] hover:bg-white/25"
                    >
                      {name}
                    </CustomLink>
                  </li>
                ))}
              </ul>
            </Show>
          </div>
        </div>
      </section>

      {/* Overview + facts */}
      <section className="mt-8 grid laptop:grid-cols-[1fr_320px] gap-6">
        <p className="whitespace-pre-line text-foreground text-lg leading-relaxed">
          {overview}
        </p>
        <aside className="h-fit rounded-[var(--radius-lg)] border border-hairline bg-surface-solid p-5 shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-between gap-4 border-hairline border-b py-2.5 text-sm">
            <span className="text-muted-foreground">{t("releaseDate")}</span>
            <span className="text-right font-semibold">{release_date}</span>
          </div>
          <Show when={runtime}>
            <div className="flex items-center justify-between gap-4 border-hairline border-b py-2.5 text-sm">
              <span className="text-muted-foreground">{t("runtime")}</span>
              <span className="text-right font-semibold">
                {runtime} {t("minutes")}
              </span>
            </div>
          </Show>
          <Show when={budget}>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <span className="text-muted-foreground">{t("budget")}</span>
              <span className="text-right font-semibold">{budget} $</span>
            </div>
          </Show>
        </aside>
      </section>

      <AnimatePresence>
        {isTrailerModalOpen && (
          <Modal onModal={() => setIsTrailerModalOpen(false)}>
            <div className="flex items-center justify-center">
              <Show
                when={movieTrailers?.length}
                fallback={
                  <Notify>
                    <h2>{t("noTrailer")}</h2>
                    <SentimentVeryDissatisfiedIcon
                      sx={{ fontSize: 70, mt: 1 }}
                    />
                  </Notify>
                }
              >
                <Frame
                  youtubeURL="https://www.youtube-nocookie.com/embed/"
                  movieTrailer={
                    movieTrailers?.find(
                      trailer =>
                        trailer.site === "YouTube" &&
                        trailer.name.toLowerCase().includes("trailer"),
                    )?.key ??
                    movieTrailers?.find(trailer => trailer.site === "YouTube")
                      ?.key ??
                    movieTrailers?.[0]?.key ??
                    ""
                  }
                />
              </Show>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </>
  );
};
