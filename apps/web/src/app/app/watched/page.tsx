"use client";

import { useTranslations } from "next-intl";

import { LibraryGallery } from "@/components/app/LibraryGallery";
import { CategoryEnum } from "@/types/library";

const WatchedPage = () => {
  const t = useTranslations("app.navigation");
  return (
    <LibraryGallery category={CategoryEnum.WATCHED} title={t("watched")} />
  );
};

export default WatchedPage;
