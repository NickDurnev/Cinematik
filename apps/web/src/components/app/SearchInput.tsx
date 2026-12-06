"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";

import {
  useIsChangedPageSetter,
  useSearchValue,
  useSearchValueSetter,
} from "@/hooks/stores";
import { useDebounce } from "@/hooks/useDebounce";

import { Input } from "../common";

interface IProps {
  isLoading?: boolean;
  /** @deprecated Prefer responsive layout; kept for callers that need fixed width */
  width?: string;
}

export const SearchInput = ({ isLoading, width }: IProps) => {
  const t = useTranslations("app");
  const searchValue = useSearchValue();
  const setSearchValue = useSearchValueSetter();
  const setIsChangedPage = useIsChangedPageSetter();

  const [inputValue, setInputValue] = useState(searchValue);
  const debounceValue = useDebounce(inputValue, 300);
  const router = useRouter();
  const pathName = usePathname();

  const isAppPage = pathName === "/app/home";

  useEffect(() => {
    setInputValue(searchValue);
  }, [searchValue]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inputValue) {
      return;
    }
    setSearchValue(inputValue);
    if (isAppPage) {
      return;
    }
    setIsChangedPage(true);
    router.push("/app/home");
  };

  useEffect(() => {
    if (debounceValue.trim().length) {
      setSearchValue(debounceValue);
    }
  }, [debounceValue, setSearchValue]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.trim();
    setInputValue(value);
    if (!value) {
      setSearchValue("");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={
        width
          ? "flex min-w-0 items-center rounded-[10px]"
          : "flex w-full min-w-0 max-w-[min(100%,11rem)] tablet:max-w-[250px] items-center rounded-[10px]"
      }
      style={width ? { width } : undefined}
      aria-label="search-form"
    >
      <div className="flex-1">
        <Input
          compact
          placeholder={t("search.placeholder")}
          value={inputValue}
          onChange={handleChange}
          disabled={isLoading}
          variant="outlined"
          size="small"
        />
      </div>
    </form>
  );
};
