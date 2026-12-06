import { type BannerKey, resolveBannerKey } from "@/libs/genre-banner";
import { cn } from "@/libs/tailwind-merge";

interface Props {
  /** Primary genre name (TMDB), e.g. "Sci-Fi", "Drama". */
  genre?: string | null;
  /** Deterministic fallback when genre is unknown (use the title id/name). */
  seed?: string | number | null;
  /** Force a specific banner key, bypassing genre/seed resolution. */
  bannerKey?: BannerKey;
  /** Fill the positioned parent as a backdrop (absolute inset-0). */
  fill?: boolean;
  className?: string;
  "aria-hidden"?: boolean;
}

/**
 * Procedurally-generated, genre-themed backdrop (no external image). Drop it
 * behind hero/spotlight content:
 *
 *   <div className="relative">
 *     <GenreBanner genre={movie.genres?.[0]?.name} seed={movie.id} fill />
 *     …content…
 *   </div>
 */
export const GenreBanner = ({
  genre,
  seed,
  bannerKey,
  fill = false,
  className,
  "aria-hidden": ariaHidden = true,
}: Props) => {
  const key = bannerKey ?? resolveBannerKey({ genre, seed });
  return (
    <div
      aria-hidden={ariaHidden}
      className={cn(
        "banner",
        `banner--${key}`,
        fill && "banner-fill",
        className,
      )}
    />
  );
};
