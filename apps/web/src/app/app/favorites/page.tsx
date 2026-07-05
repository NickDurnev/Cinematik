"use client";

import { useTranslations } from "next-intl";

import { LibraryGallery } from "@/components/app/LibraryGallery";
import { CategoryEnum } from "@/types/library";

const FavoritesPage = () => {
  const t = useTranslations("app.navigation");
  return (
    <LibraryGallery category={CategoryEnum.FAVORITES} title={t("favorites")} />
  );
};

export default FavoritesPage;
