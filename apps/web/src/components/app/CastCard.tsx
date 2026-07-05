"use client";

import { motion } from "framer-motion";
import Image from "next/image";

import { cn } from "@/libs/tailwind-merge";
import { IActor } from "@/types/general";
import { cardVariants } from "@/utils/animations";

import { Show } from "../common";
import { ImageWrapper } from "./ImageWrapper";

export const CastCard = ({ data }: { data: IActor }) => {
  const { character, name, profile_path } = data;

  return (
    <motion.div
      variants={cardVariants}
      initial="closed"
      whileInView="open"
      viewport={{ once: true }}
      className="group flex tablet:w-[136px] w-[120px] flex-col items-center text-center"
    >
      <div
        className={cn(
          "group-hover:-translate-y-1 aspect-square w-full overflow-hidden rounded-full border-2 border-hairline shadow-[var(--shadow-sm)] transition-transform duration-[var(--hover-transition)] ease-[var(--hover-time-function)] motion-reduce:group-hover:translate-y-0",
          !profile_path ? "bg-card-placeholder" : "",
        )}
      >
        <Show
          when={profile_path}
          fallback={
            <ImageWrapper>
              <Image
                src="/icons/Actor404.svg"
                alt="Actor placeholder"
                width={70}
                height={70}
                className="h-auto w-[70px]"
              />
            </ImageWrapper>
          }
        >
          <img
            src={`https://image.tmdb.org/t/p/w300${profile_path}`}
            alt={name}
            className="h-full w-full object-cover transition-transform duration-[var(--hover-transition)] ease-[var(--hover-time-function)] group-hover:scale-105 motion-reduce:group-hover:scale-100"
          />
        </Show>
      </div>
      <p className="mt-3 font-semibold text-foreground text-sm leading-tight">
        {name}
      </p>
      <Show when={character}>
        <p className="mt-0.5 text-muted-foreground text-xs leading-tight">
          {character}
        </p>
      </Show>
    </motion.div>
  );
};
