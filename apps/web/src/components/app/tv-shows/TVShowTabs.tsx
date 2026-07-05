"use client";

import { useTranslations } from "next-intl";

import { Cast } from "@/components/app/Cast";
import { GenericTabs } from "@/components/app/GenericTabs";
import ReviewList from "@/components/app/ReviewList";
import { SimilarTVShows } from "@/components/app/tv-shows/SimilarTVShows";
import { Show } from "@/components/common";
import { ITVShow } from "@/types/tv-show";

interface TVShowTabsProps {
  tvShowId: string;
  tvShowData: ITVShow;
}

export const TVShowTabs = ({ tvShowId, tvShowData }: TVShowTabsProps) => {
  const t = useTranslations("app.tvShowInfo");
  const {
    overview,
    first_air_date,
    episode_run_time,
    number_of_seasons,
    number_of_episodes,
    status,
    created_by,
    networks,
  } = tvShowData;

  const details: { label: string; value: string }[] = [
    { label: t("firstAirDate"), value: first_air_date },
    ...(episode_run_time?.[0]
      ? [
          {
            label: t("episodeRuntime"),
            value: `${episode_run_time[0]} ${t("minutes")}`,
          },
        ]
      : []),
    ...(number_of_seasons
      ? [{ label: t("numberOfSeasons"), value: `${number_of_seasons}` }]
      : []),
    ...(number_of_episodes
      ? [{ label: t("numberOfEpisodes"), value: `${number_of_episodes}` }]
      : []),
    ...(status ? [{ label: t("status"), value: status }] : []),
    ...(created_by?.length
      ? [
          {
            label: t("creators"),
            value: created_by.map(creator => creator.name).join(", "),
          },
        ]
      : []),
    ...(networks?.length
      ? [
          {
            label: t("networks"),
            value: networks.map(network => network.name).join(", "),
          },
        ]
      : []),
  ];

  const tabs = [
    {
      label: t("tabs.overview"),
      content: (
        <p className="max-w-3xl whitespace-pre-line text-foreground text-lg leading-relaxed">
          {overview}
        </p>
      ),
    },
    {
      label: t("tabs.details"),
      content: (
        <div className="grid laptop:grid-cols-3 gap-4 sm:grid-cols-2">
          {details.map(item => (
            <div
              key={item.label}
              className="rounded-[var(--radius-md)] border border-hairline bg-surface-solid p-4"
            >
              <div className="text-muted-foreground text-xs">{item.label}</div>
              <div className="mt-1 font-semibold text-foreground">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      ),
    },
    {
      label: t("tabs.reviews"),
      content: <ReviewList movieId={tvShowId} isTVShow />,
    },
  ];

  return (
    <div className="mt-10 space-y-12">
      {/* Cast */}
      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-technovier text-2xl text-foreground">
            {t("tabs.cast")}
          </h2>
          <span className="text-muted-foreground text-sm">
            {t("topBilled")}
          </span>
        </div>
        <Cast movieId={tvShowId} isTVShow />
      </section>

      {/* More about this show */}
      <section>
        <h2 className="mb-5 font-technovier text-2xl text-foreground">
          {t("moreAbout")}
        </h2>
        <GenericTabs tabs={tabs} ariaLabel="tv show info tabs" />
      </section>

      {/* More like this */}
      <Show when={tvShowId}>
        <section>
          <h2 className="mb-5 font-technovier text-2xl text-foreground">
            {t("moreLikeThis")}
          </h2>
          <SimilarTVShows tvShowId={tvShowId} />
        </section>
      </Show>
    </div>
  );
};
