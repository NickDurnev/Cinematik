/**
 * Genre → banner-key resolver for <GenreBanner/>.
 *
 * The content API has no reliable high-res banners, so hero/spotlight backdrops
 * are generated from CSS (`.banner--<key>` in `styles/genre-banners.css`) and
 * chosen by GENRE, not by title. When a title's genre is unknown we fall back
 * to a deterministic pick from a seed (its id/name) so the same title always
 * gets the same banner — no flicker between a list and a detail view.
 */

export type BannerKey =
  | "scifi"
  | "action"
  | "drama"
  | "romance"
  | "comedy"
  | "thriller"
  | "horror"
  | "fantasy"
  | "animation"
  | "adventure"
  | "crime"
  | "documentary";

export const BANNER_KEYS: BannerKey[] = [
  "scifi",
  "action",
  "drama",
  "romance",
  "comedy",
  "thriller",
  "horror",
  "fantasy",
  "animation",
  "adventure",
  "crime",
  "documentary",
];

/** TMDB genre names (and common synonyms) → banner key. */
const GENRE_MAP: Record<string, BannerKey> = {
  "science fiction": "scifi",
  "sci-fi": "scifi",
  scifi: "scifi",
  action: "action",
  war: "action",
  "action & adventure": "adventure",
  drama: "drama",
  history: "drama",
  family: "drama",
  romance: "romance",
  comedy: "comedy",
  thriller: "thriller",
  mystery: "thriller",
  suspense: "thriller",
  horror: "horror",
  fantasy: "fantasy",
  animation: "animation",
  kids: "animation",
  adventure: "adventure",
  western: "adventure",
  crime: "crime",
  documentary: "documentary",
  music: "documentary",
  "tv movie": "documentary",
};

/** Stable string hash → non-negative int (deterministic per seed). */
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export function keyForGenre(name?: string | null): BannerKey | null {
  if (!name) {
    return null;
  }
  return GENRE_MAP[name.trim().toLowerCase()] ?? null;
}

/** Resolve a banner key from a genre name, or deterministically from a seed. */
export function resolveBannerKey(opts: {
  genre?: string | null;
  seed?: string | number | null;
}): BannerKey {
  const fromGenre = keyForGenre(opts.genre);
  if (fromGenre) {
    return fromGenre;
  }
  const seed = String(opts.seed ?? opts.genre ?? "cinematik");
  return BANNER_KEYS[hash(seed) % BANNER_KEYS.length];
}
