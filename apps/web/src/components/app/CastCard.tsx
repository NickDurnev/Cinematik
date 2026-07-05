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
      className={cn(
        "group relative aspect-[2/3] tablet:w-[168px] w-[150px] overflow-hidden rounded-[var(--radius-lg)] text-link shadow-[var(--shadow-sm)] transition-[transform,box-shadow] duration-[var(--hover-transition)] ease-[var(--hover-time-function)]",
        "hover:-translate-y-1 hover:shadow-[var(--shadow-lg)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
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
              width={80}
              height={120}
              className="h-auto w-[80px]"
            />
          </ImageWrapper>
        }
      >
        <img
          src={`https://image.tmdb.org/t/p/w300${profile_path}`}
          alt={name}
          className="h-full w-full object-cover transition-transform duration-[var(--hover-transition)] ease-[var(--hover-time-function)] group-hover:scale-[1.05] motion-reduce:group-hover:scale-100"
        />
      </Show>
      <div className="absolute inset-x-0 bottom-0 bg-nav-bar-bg px-3 py-2 text-left backdrop-blur-md">
        <p className="truncate font-semibold text-foreground text-sm">{name}</p>
        <Show when={character}>
          <p className="truncate text-link text-xs">{character}</p>
        </Show>
      </div>
    </motion.div>
  );
};
