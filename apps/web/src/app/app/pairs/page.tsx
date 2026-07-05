"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useCallback } from "react";

import { InviteUI, PairsList, SessionView } from "@/components/app/pairs";
import { Button } from "@/components/common";
import { useUserPairs } from "@/services/pairs/query-hooks";
import { PairWithOtherUser } from "@/types/pairs";

function PairsPageContent() {
  const t = useTranslations("app.pairs");
  const router = useRouter();
  const searchParams = useSearchParams();

  // The active pair lives in the URL so a session survives navigating away to a
  // details page and back — the swipe deck is restored to the same title.
  const selectedPairId = searchParams.get("pair");
  const { data: pairs } = useUserPairs();
  const selectedPair = pairs?.find(pair => pair.id === selectedPairId) ?? null;

  const openPair = useCallback(
    (pair: PairWithOtherUser) => {
      router.push(`/app/pairs?pair=${pair.id}`);
    },
    [router],
  );

  const closePair = useCallback(() => {
    router.push("/app/pairs");
  }, [router]);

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
            <PairsList onSelectPair={openPair} />
          </div>
        </>
      ) : (
        <div className="mx-auto w-full max-w-4xl">
          <Button onClick={closePair} customVariant="ghost" className="mb-4">
            ← {t("backToPairs")}
          </Button>
          <SessionView pair={selectedPair} onExit={closePair} />
        </div>
      )}
    </div>
  );
}

export default function PairsPage() {
  return (
    <Suspense fallback={null}>
      <PairsPageContent />
    </Suspense>
  );
}
