import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  addMovieToLibrary,
  deleteMovieFromLibrary,
  getAllLibraryMovies,
  getLibraryMovies,
  updateLibraryMovie,
} from "@/services/library/service";
import { CategoryEnum, ILibraryMoviePartial } from "@/types/library";
import { MediaType } from "@/types/pairs";

export const libraryKeys = {
  ids: ["library-ids"] as const,
  lists: ["library-movies"] as const,
};

export const useLibraryMovies = (category: CategoryEnum) =>
  useInfiniteQuery({
    queryKey: [...libraryKeys.lists, category],
    queryFn: ({ pageParam = 1 }) =>
      getLibraryMovies({ page: pageParam, category }),
    initialPageParam: 1,
    getNextPageParam: lastPage => {
      if (lastPage.meta.page < lastPage.meta.total_pages) {
        return lastPage.meta.page + 1;
      }
      return undefined;
    },
  });

/**
 * The ids, TMDB ids, categories and media types of every entry of the user's
 * library. Only the library mutations below change it, and each invalidates it.
 */
export const useLibraryIds = () =>
  useQuery({
    queryKey: libraryKeys.ids,
    queryFn: getAllLibraryMovies,
    select: response => response.data,
    staleTime: Number.POSITIVE_INFINITY,
  });

/** The library entry of one TMDB title, or undefined when it is not in the library. */
export const useLibraryEntry = (
  mediaType: MediaType,
  tmdbId: number,
): ILibraryMoviePartial | undefined => {
  const { data } = useLibraryIds();
  return data?.find(
    entry => entry.media_type === mediaType && entry.idb_id === tmdbId,
  );
};

// Runs when a library request settles, also after an error: a refused request
// (409, 404) means this tab's library state is old. Returns the promise, so the
// mutation stays pending, and the controls disabled, until the ids are fresh.
const useInvalidateLibrary = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: libraryKeys.ids }),
      queryClient.invalidateQueries({ queryKey: libraryKeys.lists }),
    ]);
};

export const useAddMovieToLibrary = () => {
  const invalidateLibrary = useInvalidateLibrary();
  return useMutation({
    mutationKey: ["add-movie-to-library"],
    mutationFn: addMovieToLibrary,
    onSettled: invalidateLibrary,
  });
};

export const useUpdateLibraryMovie = () => {
  const invalidateLibrary = useInvalidateLibrary();
  return useMutation({
    mutationKey: ["update-library-movie"],
    mutationFn: updateLibraryMovie,
    onSettled: invalidateLibrary,
  });
};

export const useDeleteLibraryMovie = () => {
  const invalidateLibrary = useInvalidateLibrary();
  return useMutation({
    mutationKey: ["delete-library-movie"],
    mutationFn: deleteMovieFromLibrary,
    onSettled: invalidateLibrary,
  });
};
