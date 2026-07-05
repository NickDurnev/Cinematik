"use client";

import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import { motion } from "framer-motion";

import { cn } from "@/libs/tailwind-merge";
import { IActor } from "@/types/general";
import { cardVariants } from "@/utils/animations";

import { Show } from "../common";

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
            <div className="flex h-full w-full items-center justify-center bg-card-placeholder text-white/55">
              <PersonRoundedIcon style={{ fontSize: 56 }} />
            </div>
          }
        >
          <img
            src={`https://image.tmdb.org/t/p/w300${profile_path}`}
            alt={name}
            className="h-full w-full object-cover object-top"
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
