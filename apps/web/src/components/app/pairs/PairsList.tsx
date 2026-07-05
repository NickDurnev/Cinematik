"use client";

import { useTranslations } from "next-intl";

import { Avatar, Button } from "@/components/common";
import { useDeletePair, useUserPairs } from "@/services/pairs/query-hooks";
import { PairWithOtherUser } from "@/types/pairs";

interface PairsListProps {
  onSelectPair: (pair: PairWithOtherUser) => void;
}

export const PairsList = ({ onSelectPair }: PairsListProps) => {
  const t = useTranslations("app.pairs");
  const { data: pairs, isLoading } = useUserPairs();
  const deletePair = useDeletePair();

  if (isLoading) {
    return <div className="text-center">{t("loadingPairs")}</div>;
  }

  if (!pairs?.length) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-[var(--radius-lg)] border border-hairline border-dashed p-8 text-center">
        <p className="text-muted-foreground">{t("noPairs")}</p>
      </div>
    );
  }

  return (
    <div className="grid tablet:grid-cols-2 gap-4">
      {pairs.map(pair => (
        <div
          key={pair.id}
          className="relative flex flex-col gap-4 rounded-[var(--radius-lg)] border border-hairline bg-surface-solid p-4 transition-colors duration-[var(--hover-transition)] hover:border-primary/40"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-12">
              <Avatar
                picture={pair.otherUser.picture ?? undefined}
                name={pair.otherUser.name}
                size={48}
              />
            </div>
            <div className="min-w-0 text-left">
              <h3 className="truncate font-semibold text-foreground text-lg">
                {pair.otherUser.name}
              </h3>
              <p className="truncate text-muted-foreground text-sm">
                {pair.otherUser.email}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={() => onSelectPair(pair)}
              customVariant="filled"
              className="flex-1"
            >
              {t("startSession")}
            </Button>
            <Button
              onClick={() => {
                if (confirm(t("removeConfirm"))) {
                  deletePair.mutate(pair.id);
                }
              }}
              customVariant="ghost"
              className="hover:text-destructive!"
            >
              {t("remove")}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};
