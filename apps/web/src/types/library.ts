import { IBaseMovieData } from "./general";
import { MediaType } from "./pairs";

export enum CategoryEnum {
  WATCHED = "watched",
  FAVORITES = "favorites",
}

export interface ILibraryMovie extends IBaseMovieData {
  id: string;
  idb_id: number;
  media_type: MediaType;
  user_id: string;
  category: CategoryEnum;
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
