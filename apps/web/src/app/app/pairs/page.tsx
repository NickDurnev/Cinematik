"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { InviteUI, PairsList, SessionView } from "@/components/app/pairs";
import { Button } from "@/components/common";
import { PairWithOtherUser } from "@/types/pairs";

export default function PairsPage() {
  const t = useTranslations("app.pairs");
  const [selectedPair, setSelectedPair] = useState<PairWithOtherUser | null>(
    null,
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 pb-20">
      <div className="text-center">
        <h1 className="mb-2 font-technovier text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>

      {!selectedPair ? (
        <>
          <InviteUI />

          <div className="space-y-4">
            <h2 className="font-technovier text-foreground text-xl">
              {t("yourPairs")}
            </h2>
            <PairsList onSelectPair={setSelectedPair} />
          </div>
        </>
      ) : (
        <div className="mx-auto w-full max-w-4xl">
          <Button
            onClick={() => setSelectedPair(null)}
            customVariant="ghost"
            className="mb-4"
          >
            ← {t("backToPairs")}
          </Button>
          <SessionView
            pair={selectedPair}
            onExit={() => setSelectedPair(null)}
          />
        </div>
      )}
    </div>
  );
}
