"use client";

import Image from "next/image";

import { cn } from "@/libs/tailwind-merge";
import { useMoviesByActor } from "@/services/movies/query-hooks";
import { IActor } from "@/types/general";
import { IMovie } from "@/types/movie";

import { CustomLink, Show } from "../common";
import { ContentCard } from "./ContentCard";
import { ImageWrapper } from "./ImageWrapper";

export const ActorInfo = ({ data }: { data: IActor }) => {
  const {
    biography,
    profile_path,
    name,
    birthday,
    deathday,
    gender,
    place_of_birth,
    popularity,
  } = data;

  // The movie_credits endpoint returns { cast, crew, id } (not a bare array).
  const { data: credits } = useMoviesByActor({ actorId: `${data.id}` });
  const knownFor: IMovie[] = Array.isArray(credits)
    ? credits
    : ((credits as unknown as { cast?: IMovie[] } | undefined)?.cast ?? []);

  return (
    <>
      <div className="mt-2 flex tablet:flex-row flex-col tablet:items-start items-center gap-8">
        <div
          className={cn(
            "aspect-[2/3] laptopM:w-[280px] w-[240px] flex-none overflow-hidden rounded-[var(--radius-lg)] border border-hairline shadow-[var(--shadow-lg)]",
            !profile_path && "bg-card-placeholder",
          )}
        >
          <Show
            when={profile_path}
            fallback={
              <ImageWrapper>
                <Image
                  src="/icons/Actor404.svg"
                  alt="Actor placeholder"
                  width={120}
                  height={180}
                  className="h-auto w-[120px]"
                />
              </ImageWrapper>
            }
          >
            <img
              src={`https://image.tmdb.org/t/p/w400${profile_path}`}
              alt={name}
              className="h-full w-full object-cover"
            />
          </Show>
        </div>

        <div className="min-w-0 flex-1 tablet:text-left text-center">
          <p className="mb-2 font-technovier text-link text-xs uppercase tracking-[0.2em]">
            Actor
          </p>
          <h2 className="font-technovier text-[clamp(1.9rem,4vw,3rem)] leading-[1.05]">
            {name}
          </h2>

          <div className="mt-4 flex flex-wrap tablet:justify-start justify-center gap-2">
            <Show when={popularity}>
              <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-bg-icon px-3 py-1 font-semibold text-link text-sm">
                ★ {popularity?.toFixed(1)}
              </span>
            </Show>
            <Show when={gender}>
              <span className="inline-flex items-center rounded-full border border-hairline bg-bg-icon px-3 py-1 font-semibold text-link text-sm">
                {gender === 1 ? "Female" : "Male"}
              </span>
            </Show>
          </div>

          <Show when={biography}>
            <p className="mt-5 whitespace-pre-line text-foreground leading-relaxed">
              {biography}
            </p>
          </Show>

          <aside className="mt-6 max-w-md rounded-[var(--radius-lg)] border border-hairline bg-surface-solid p-5 text-left shadow-[var(--shadow-sm)]">
            <Show when={birthday}>
              <div className="flex items-center justify-between gap-4 border-hairline border-b py-2.5 text-sm">
                <span className="text-muted-foreground">Born</span>
                <span className="text-right font-semibold">{birthday}</span>
              </div>
            </Show>
            <Show when={deathday}>
              <div className="flex items-center justify-between gap-4 border-hairline border-b py-2.5 text-sm">
                <span className="text-muted-foreground">Died</span>
                <span className="text-right font-semibold">{deathday}</span>
              </div>
            </Show>
            <div className="flex items-center justify-between gap-4 border-hairline border-b py-2.5 text-sm">
              <span className="text-muted-foreground">Gender</span>
              <span className="text-right font-semibold">
                {gender === 1 ? "Female" : "Male"}
              </span>
            </div>
            <Show when={place_of_birth}>
              <div className="flex items-center justify-between gap-4 border-hairline border-b py-2.5 text-sm">
                <span className="text-muted-foreground">Place of birth</span>
                <span className="text-right font-semibold">
                  {place_of_birth}
                </span>
              </div>
            </Show>
            <Show when={popularity}>
              <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="text-muted-foreground">Popularity</span>
                <span className="text-right font-semibold">
                  {popularity?.toFixed(1)}
                </span>
              </div>
            </Show>
          </aside>
        </div>
      </div>

      <Show when={knownFor.length}>
        <section className="mt-12">
          <h2 className="mb-5 font-technovier text-2xl text-foreground">
            Known for
          </h2>
          <div className="gallery-container">
            {knownFor.slice(0, 12).map(movie => (
              <CustomLink key={movie.id} href={`/app/movies/${movie.id}`}>
                <ContentCard data={movie} />
              </CustomLink>
            ))}
          </div>
        </section>
      </Show>
    </>
  );
};
