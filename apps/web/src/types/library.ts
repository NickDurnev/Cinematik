import { IBaseMovieData, IGenre } from "./general";
import { MediaType } from "./pairs";

export enum CategoryEnum {
  WATCHED = "watched",
  FAVORITES = "favorites",
}

/**
 * A library entry as the API returns it: the stored row of the `movies` table
 * (`apps/api/src/movies/schema.ts`).
 */
export interface ILibraryMovie {
  id: string;
  user_id: string | null;
  idb_id: number;
  media_type: MediaType;
  category: CategoryEnum;
  title: string;
  poster_path: string | null;
  vote_average: number;
  genres: IGenre[];
  release_date: string;
  tagline: string | null;
  runtime: number | null;
  budget: number | null;
  overview: string;
  created_at: string;
  updated_at: string;
}

export interface IAddToLibraryMovieDto extends Omit<IBaseMovieData, "tagline"> {
  idb_id: number;
  /** Optional in the API: an add leaves out a title without a tagline. */
  tagline?: string;
  media_type: MediaType;
  category: CategoryEnum;
}

export type ILibraryMoviePartial = Pick<
  ILibraryMovie,
  "id" | "idb_id" | "category" | "media_type"
>;
