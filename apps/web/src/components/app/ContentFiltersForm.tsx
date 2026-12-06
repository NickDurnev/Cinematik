import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FormEvent, useEffect, useMemo, useState } from "react";

import {
  useContentFilters,
  useContentFiltersSetter,
  useMovieGenres,
  useSearchValue,
  useSearchValueSetter,
  useTVShowGenres,
} from "@/hooks/stores";
import { ContentType, DateOption, Option } from "@/types/general";
import { DEFAULT_CONTENT_FILTERS } from "@/utils/constants";
import { getCurrentDate } from "@/utils/dates";

import { Autocomplete, Button, Chip, Select } from "../common";

type Props = {
  contentValue: ContentType;
  handleFilterClick: () => void;
};

export const ContentFiltersForm = ({
  contentValue,
  handleFilterClick,
}: Props) => {
  const t = useTranslations("app.filters");
  const router = useRouter();
  const pathName = usePathname();

  const movieGenres = useMovieGenres();
  const tvShowGenres = useTVShowGenres();

  const contentFilters = useContentFilters();
  const setContentFilters = useContentFiltersSetter();

  const searchValue = useSearchValue();
  const setSearchValue = useSearchValueSetter();

  const DATE_OPTIONS = useMemo(
    () => [
      { label: t("decades.1950s"), value: "1950-01-01" },
      { label: t("decades.1960s"), value: "1960-01-01" },
      { label: t("decades.1970s"), value: "1970-01-01" },
      { label: t("decades.1980s"), value: "1980-01-01" },
      { label: t("decades.1990s"), value: "1990-01-01" },
      { label: t("decades.2000s"), value: "2000-01-01" },
      { label: t("decades.2010s"), value: "2010-01-01" },
      { label: t("decades.2020s"), value: "2020-01-01" },
      { label: t("dates.current"), value: getCurrentDate() },
    ],
    [t],
  );

  const SORT_OPTIONS = useMemo(
    () => [
      { label: t("sort.popularity"), value: "popularity.desc" },
      { label: t("sort.releaseDate"), value: "primary_release_date.desc" },
      { label: t("sort.voteAverage"), value: "vote_average.desc" },
    ],
    [t],
  );

  const [selectedGenres, setSelectedGenres] = useState<Option[]>([]);
  const [selectedSort, setSelectedSort] = useState<Option>(SORT_OPTIONS[0]);
  const [startDate, setStartDate] = useState<DateOption | null>(null);
  const [endDate, setEndDate] = useState<DateOption | null>(null);

  useEffect(() => {
    if (contentFilters) {
      setSelectedGenres(contentFilters.selectedGenres);
      setSelectedSort(
        contentFilters.selectedSort ||
          SORT_OPTIONS.find(opt => opt.value === "popularity.desc") ||
          SORT_OPTIONS[0],
      );
      setStartDate(contentFilters.startDate);
      setEndDate(contentFilters.endDate);
    }
  }, [contentFilters, SORT_OPTIONS]);

  const isAppPage = pathName === "/app/home";
  const isButtonDisabled = !!(
    (startDate && !endDate) ||
    (!startDate && endDate)
  );

  const contentGenres = useMemo<Option[] | null>(() => {
    const list =
      contentValue === ContentType.MOVIE ? movieGenres : tvShowGenres;
    if (!list?.length) {
      return null;
    }
    return list.map(({ id, name }) => ({ label: name, value: id }));
  }, [movieGenres, tvShowGenres, contentValue]);

  const toggleGenre = (genre: Option) => {
    setSelectedGenres(prev =>
      prev.some(g => g.value === genre.value)
        ? prev.filter(g => g.value !== genre.value)
        : [...prev, genre],
    );
  };

  const handleSelectDate = (selectedValue: string, type: "start" | "end") => {
    const idx = DATE_OPTIONS.findIndex(({ value }) => value === selectedValue);
    if (idx === -1) {
      return;
    }

    const date: DateOption = { value: selectedValue, index: idx };

    if (type === "start") {
      if (endDate && date.index > endDate.index) {
        setEndDate(null);
      }
      setStartDate(date);
    } else if (type === "end") {
      if (startDate && date.index < startDate.index) {
        setStartDate(null);
      }
      setEndDate(date);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setContentFilters({
      selectedGenres,
      selectedSort,
      startDate,
      endDate,
    });
    handleFilterClick();
    if (searchValue) {
      setSearchValue("");
    }
    if (isAppPage) {
      return;
    }
    router.push("/app/home");
  };

  return (
    <div className="px-3 py-6 text-start text-foreground">
      <h2 className="font-semibold text-2xl">{t("title")}</h2>
      <form
        onSubmit={handleSubmit}
        className="mt-4 flex flex-col gap-6"
        aria-label="search-form"
      >
        <fieldset className="min-w-0 border-0 p-0">
          <legend className="mb-3 font-technovier text-link text-xs uppercase tracking-[0.06em]">
            {t("genres")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {contentGenres?.map(genre => (
              <Chip
                key={genre.value}
                active={selectedGenres.some(g => g.value === genre.value)}
                onClick={() => toggleGenre(genre)}
              >
                {genre.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-start gap-4">
          <Autocomplete
            options={SORT_OPTIONS}
            multiple={false}
            label={t("showFirstBy")}
            placeholder={t("sort.popularity")}
            onChange={value => setSelectedSort(value as Option)}
            value={selectedSort}
            sx={{ width: "200px" }}
          />
          <Select
            options={DATE_OPTIONS}
            label={t("from")}
            onChange={e => handleSelectDate(e.target.value as string, "start")}
            value={startDate?.value ?? ""}
            sx={{ width: "150px", height: "55px" }}
          />
          <Select
            options={DATE_OPTIONS}
            label={t("to")}
            onChange={e => handleSelectDate(e.target.value as string, "end")}
            value={endDate?.value ?? ""}
            sx={{ width: "150px", height: "55px" }}
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            disabled={isButtonDisabled}
            type="submit"
            customVariant="secondary"
          >
            {t("apply")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setContentFilters(DEFAULT_CONTENT_FILTERS);
            }}
            customVariant="ghost"
          >
            {t("clear")}
          </Button>
        </div>
      </form>
    </div>
  );
};
