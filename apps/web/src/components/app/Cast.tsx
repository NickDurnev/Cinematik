"use client";

import SentimentVeryDissatisfiedIcon from "@mui/icons-material/SentimentVeryDissatisfied";
import { toast } from "react-toastify";

import { CustomLink, Show, Spinner } from "@/components/common";
import { useMovieCast } from "@/services/movies/query-hooks";
import { useTVShowCast } from "@/services/tv-shows/query-hooks";
import { IActor } from "@/types/general";

import { CastCard } from "./CastCard";
import { Notify } from "./Notify";

export const Cast = ({
  movieId,
  isTVShow = false,
}: {
  movieId: string;
  isTVShow?: boolean;
}) => {
  const movieCast = useMovieCast({ movieId });
  const tvShowCast = useTVShowCast({ tvShowId: movieId });

  const { data, error, isPending, isError } = isTVShow ? tvShowCast : movieCast;

  if (isPending) {
    return <Spinner />;
  }

  if (isError) {
    return toast.error(error?.message);
  }

  return (
    <Show
      when={data && data.length !== 0}
      fallback={
        <Notify>
          <h2>
            We don't have info about cast for this{" "}
            {isTVShow ? "TV show" : "movie"}
          </h2>
          <SentimentVeryDissatisfiedIcon sx={{ fontSize: 70, mt: 1 }} />
        </Notify>
      }
    >
      <ul className="flex snap-x gap-4 overflow-x-auto pt-1 pb-3">
        {data?.map((actor: IActor) => {
          const { id, cast_id } = actor;
          return (
            <li key={cast_id} className="shrink-0 snap-start">
              <CustomLink href={`/app/actors/${id}`}>
                <CastCard data={actor} />
              </CustomLink>
            </li>
          );
        })}
      </ul>
    </Show>
  );
};
