"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useInView } from "react-intersection-observer";
import { toast } from "react-toastify";

import { ContentCard } from "@/components/app";
import {
  AnimatedPage,
  CustomLink,
  GallerySkeleton,
  QueryTrigger,
  Show,
} from "@/components/common";
import { useLibraryMovies } from "@/services/library/query-hooks";
import { CategoryEnum } from "@/types/library";
import { IMovie } from "@/types/movie";
import { MediaType } from "@/types/pairs";

interface Props {
  category: CategoryEnum;
  title: string;
}

export const LibraryGallery = ({ category, title }: Props) => {
  const t = useTranslations("app.library");
  const { ref: listRef, inView } = useInView({ threshold: 0.1 });

  const {
    data,
    isError,
    error,
    isPending,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useLibraryMovies(category);

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isError) {
    toast.error(error?.message);
    return null;
  }

  if (isPending) {
    return (
      <AnimatedPage>
        <GallerySkeleton />
      </AnimatedPage>
    );
  }

  const items = data.pages.flatMap(page => page.data);

  return (
    <AnimatedPage>
      <h1 className="mb-6 font-technovier text-2xl text-foreground xl:mb-10 xl:text-3xl">
        {title}
      </h1>

      <Show
        when={items.length}
        fallback={
          <div className="mx-auto mt-10 flex max-w-md flex-col items-center gap-2 rounded-[var(--radius-lg)] border border-hairline border-dashed p-10 text-center">
            <h2 className="font-technovier text-foreground text-xl uppercase">
              {t("emptyTitle")}
            </h2>
            <p className="text-muted-foreground">{t("emptyText")}</p>
          </div>
        }
      >
        <ul className="gallery-container">
          {items.map(item => (
            <li key={item.id}>
              <CustomLink
                href={`/app/${item.media_type === MediaType.TV ? "tv-shows" : "movies"}/${item.idb_id}`}
              >
                <ContentCard data={item as unknown as IMovie} />
              </CustomLink>
            </li>
          ))}
        </ul>

        {hasNextPage && <QueryTrigger ref={listRef} />}
      </Show>
    </AnimatedPage>
  );
};
