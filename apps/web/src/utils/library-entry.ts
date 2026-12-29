import { IAddToLibraryMovieDto } from "@/types/library";

type LibraryEntry = Omit<IAddToLibraryMovieDto, "category">;

/** The API stores `title` and `tagline` in columns of this length. */
const MAX_TEXT_LENGTH = 255;

/**
 * The fields of a title page for a library add. TMDB sends null for a text it
 * has no data for.
 */
export type LibraryEntrySource = Omit<
  LibraryEntry,
  "release_date" | "overview" | "tagline"
> & {
  release_date?: string | null;
  overview?: string | null;
  tagline?: string | null;
};

/**
 * The body of a library add for a title. The API requires `release_date` and
 * `overview` as strings and takes `tagline` only as a string: a missing value
 * becomes an empty string, a missing tagline is left out. `title` and `tagline`
 * are cut to the length that the API accepts.
 */
export const toLibraryEntry = ({
  release_date,
  overview,
  tagline,
  title,
  ...rest
}: LibraryEntrySource): LibraryEntry => ({
  ...rest,
  title: title.slice(0, MAX_TEXT_LENGTH),
  release_date: release_date ?? "",
  overview: overview ?? "",
  ...(tagline == null ? {} : { tagline: tagline.slice(0, MAX_TEXT_LENGTH) }),
});
