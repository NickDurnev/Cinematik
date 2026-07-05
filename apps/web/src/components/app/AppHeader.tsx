"use client";

import TuneIcon from "@mui/icons-material/Tune";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { SegmentedControl, Show, ThemeSwitcher } from "@/components/common";
import {
  useContentType,
  useContentTypeSetter,
  useMovieGenres,
  useMovieGenresSetter,
  useTVShowGenres,
  useTVShowGenresSetter,
} from "@/hooks/stores";
import useSizeScreen from "@/hooks/useSizeScreen";
import { cn } from "@/libs/tailwind-merge";
import { useAllMovieGenres } from "@/services/movies/query-hooks";
import { useAllTVShowGenres } from "@/services/tv-shows/query-hooks";
import { ContentType, ScreenType } from "@/types/general";

import { Button, Drawer, DropMenu } from "../common";
import { ContentFiltersForm } from "./ContentFiltersForm";
import { SearchInput } from "./SearchInput";
import { UserMenu } from "./UserMenu";

export const AppHeader = () => {
  const t = useTranslations("app.header");
  const [isDropMenuOpen, setIsDropMenuOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const contentValue = useContentType();
  const setContentValue = useContentTypeSetter();
  const screenSize = useSizeScreen();
  const isPhone = screenSize === ScreenType.PHONE;

  const movieGenresValue = useMovieGenres();
  const tvShowGenresValue = useTVShowGenres();
  const setMovieGenres = useMovieGenresSetter();
  const setTVShowGenres = useTVShowGenresSetter();

  const pathname = usePathname();
  const isNotPorfilePage = !pathname.includes("profile");
  // The Movies/TV toggle only drives the home discovery feed, so it's
  // misleading elsewhere — show it on the home page only.
  const isHomePage = pathname === "/app/home";

  const { data: movieGenres, isSuccess: movieGenresSuccess } =
    useAllMovieGenres(!movieGenresValue.length);
  const { data: tvShowGenres, isSuccess: tvShowGenresSuccess } =
    useAllTVShowGenres(!tvShowGenresValue.length);

  const TYPE_OPTIONS = useMemo(
    () => [
      { label: t("movie"), value: ContentType.MOVIE },
      { label: t("tvShow"), value: ContentType.TV },
    ],
    [t],
  );

  useEffect(() => {
    if (movieGenresSuccess) {
      setMovieGenres(movieGenres);
    }
  }, [movieGenresSuccess, movieGenres, setMovieGenres]);

  useEffect(() => {
    if (tvShowGenresSuccess) {
      setTVShowGenres(tvShowGenres);
    }
  }, [tvShowGenresSuccess, tvShowGenres, setTVShowGenres]);

  const handleFilterClick = () => {
    if (isPhone) {
      setIsDrawerOpen(prev => !prev);
    } else {
      setIsDropMenuOpen(prev => !prev);
    }
  };

  return (
    <>
      <div className="mx-auto tablet:mr-0 mb-14 tablet:mb-5 tablet:ml-auto flex w-full max-w-full flex-wrap items-start tablet:items-center justify-between gap-3 tablet:gap-4 px-0">
        <Show when={isNotPorfilePage}>
          <div className="flex tablet:w-auto w-full max-w-full tablet:flex-row flex-col items-start tablet:items-center justify-start gap-3 tablet:gap-4">
            <SearchInput />
            <Show when={isHomePage}>
              <div className="pt-1 tablet:pt-1.5">
                <SegmentedControl
                  ariaLabel={t("type")}
                  value={contentValue}
                  onChange={setContentValue}
                  options={TYPE_OPTIONS}
                />
              </div>
            </Show>
            <div className="tablet:p-0 px-0">
              <Button
                isIconButton={true}
                aria-label="content-filters"
                onClick={handleFilterClick}
              >
                <TuneIcon sx={{ fontSize: 32 }} />
              </Button>
            </div>
          </div>
        </Show>
        <div
          className={cn(
            "flex items-center gap-x-6 tablet:p-0 py-3",
            !isNotPorfilePage && "ml-auto",
          )}
        >
          <ThemeSwitcher />
          <UserMenu />
        </div>
      </div>
      <DropMenu isOpen={isDropMenuOpen}>
        <ContentFiltersForm
          contentValue={contentValue}
          handleFilterClick={handleFilterClick}
        />
      </DropMenu>
      <Drawer
        isOpen={isDrawerOpen}
        setIsOpen={setIsDrawerOpen}
        sx={{
          width: "100%",
          height: "100%",
          backgroundColor: "var(--secondary)",
          color: "var(--foreground)",
        }}
      >
        <ContentFiltersForm
          contentValue={contentValue}
          handleFilterClick={handleFilterClick}
        />
      </Drawer>
    </>
  );
};
