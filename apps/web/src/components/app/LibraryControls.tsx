"use client";

import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import StarIcon from "@mui/icons-material/Star";
import TvIcon from "@mui/icons-material/Tv";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { Button, Show } from "@/components/common";
import {
  useAddMovieToLibrary,
  useDeleteLibraryMovie,
  useLibraryEntry,
  useLibraryIds,
  useUpdateLibraryMovie,
} from "@/services/library/query-hooks";
import { CategoryEnum } from "@/types/library";
import { MediaType } from "@/types/pairs";
import { LibraryEntrySource, toLibraryEntry } from "@/utils/library-entry";

interface Props {
  mediaType: MediaType;
  tmdbId: number;
  /** The TMDB fields of this title that an add sends. */
  entry: LibraryEntrySource;
}

const showError = (error: Error) => {
  toast.error(error.message);
};

/**
 * The library state of one title: add it to the favourites, move it to watched,
 * or remove it. The state comes from the library ids that the API returns.
 */
export const LibraryControls = ({ mediaType, tmdbId, entry }: Props) => {
  const t = useTranslations(
    mediaType === MediaType.TV ? "app.tvShowInfo" : "app.movieInfo",
  );
  const tLibrary = useTranslations("app.library");
  const { isPending: isIdsPending, isError: isIdsError } = useLibraryIds();
  const libraryEntry = useLibraryEntry(mediaType, tmdbId);

  const { mutate: addToLibrary, isPending: isAddPending } =
    useAddMovieToLibrary();
  const { mutate: updateEntry, isPending: isUpdatePending } =
    useUpdateLibraryMovie();
  const { mutate: removeEntry, isPending: isRemovePending } =
    useDeleteLibraryMovie();

  // Until the library state is known, no control may send a request.
  const isBusy =
    isIdsPending ||
    isIdsError ||
    isAddPending ||
    isUpdatePending ||
    isRemovePending;
  const isWatched = libraryEntry?.category === CategoryEnum.WATCHED;

  const handleAddClick = () => {
    addToLibrary(
      { ...toLibraryEntry(entry), category: CategoryEnum.FAVORITES },
      { onError: showError },
    );
  };

  // Only a favourite can move: the control is disabled for a watched title.
  const handleWatchedClick = () => {
    if (libraryEntry) {
      updateEntry(
        { id: libraryEntry.id, category: CategoryEnum.WATCHED },
        { onError: showError },
      );
    }
  };

  const handleRemoveClick = () => {
    if (libraryEntry) {
      removeEntry(libraryEntry.id, { onError: showError });
    }
  };

  return (
    <>
      <Show
        when={libraryEntry}
        fallback={
          <Button
            onClick={handleAddClick}
            disabled={isBusy}
            endIcon={!isAddPending && <StarIcon fontSize="inherit" />}
            loading={isAddPending}
            loadingPosition="end"
            customVariant="ghost"
            className="text-white!"
          >
            {t("addToFavorites")}
          </Button>
        }
      >
        <Button
          onClick={handleWatchedClick}
          disabled={isBusy || isWatched}
          endIcon={!isUpdatePending && <TvIcon fontSize="inherit" />}
          loading={isUpdatePending}
          loadingPosition="end"
          customVariant="ghost"
          className="text-white!"
        >
          {t("addToWatched")}
        </Button>
        <Button
          onClick={handleRemoveClick}
          disabled={isBusy}
          endIcon={!isRemovePending && <DeleteOutlineIcon fontSize="inherit" />}
          loading={isRemovePending}
          loadingPosition="end"
          customVariant="ghost"
          className="text-white!"
        >
          {t("removeFromLibrary")}
        </Button>
      </Show>
      <Show when={isIdsError}>
        <p className="w-full text-sm text-white/80">
          {tLibrary("stateUnavailable")}
        </p>
      </Show>
    </>
  );
};
