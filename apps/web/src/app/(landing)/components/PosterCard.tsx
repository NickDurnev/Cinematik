import { clsx } from "clsx";

import { Poster } from "./posters";

interface PosterCardProps {
  poster: Poster;
  className?: string;
}

/** A movie poster with a dark gradient scrim and title/genre/rating footer. */
export const PosterCard = ({ poster, className }: PosterCardProps) => (
  <div
    className={clsx(
      "relative overflow-hidden rounded-[var(--radius-xl)] border border-hairline shadow-[var(--shadow-lg)]",
      className,
    )}
  >
    <div className={clsx("absolute inset-0", poster.art)} />
    <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_38%,rgba(6,8,16,0.86)_100%)]" />
    <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-white">
      <div className="text-[0.7rem] text-white/70 uppercase tracking-[0.18em]">
        {poster.genre}
      </div>
      <div className="mt-1 font-technovier text-2xl uppercase leading-none tracking-wide">
        {poster.name}
      </div>
      <div className="mt-2 flex items-center gap-2 text-[0.82rem] text-white/85">
        <span className="font-semibold text-rating-star">
          ★ {poster.rating}
        </span>
        <span className="rounded-full border border-white/25 px-2 py-0.5 text-[0.72rem]">
          {poster.year}
        </span>
        <span className="rounded-full border border-white/25 px-2 py-0.5 text-[0.72rem]">
          {poster.runtime}
        </span>
      </div>
    </div>
  </div>
);
