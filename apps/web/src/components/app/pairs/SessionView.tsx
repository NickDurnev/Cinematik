"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { toast } from "react-toastify";

import { Button } from "@/components/common";
import { Select } from "@/components/common/Select";
import { usePairEvents } from "@/hooks/usePairEvents";
import { usePresence } from "@/hooks/usePresence";
import {
  useAcceptFilters,
  useActiveSession,
  useCreateSession,
  useProposeFilters,
} from "@/services/pairs/query-hooks";
import { MediaType, PairWithOtherUser, SessionStatus } from "@/types/pairs";

import { SwipeScreen } from "./SwipeScreen";

interface SessionViewProps {
  pair: PairWithOtherUser;
  onExit: () => void;
}

export const SessionView = ({ pair, onExit }: SessionViewProps) => {
  const t = useTranslations("app.pairs");
  const { data: session, isLoading } = useActiveSession(pair.id);
  // The open pair stays in its socket room for the whole session, so the
  // waiting creator also gets the partner's session events.
  const pairEvents = usePairEvents(pair.id);
  // "Online" means the partner is connected to the app, on any page.
  const { isUserOnline } = usePresence();
  const createSession = useCreateSession();
  const proposeFilters = useProposeFilters();
  const acceptFilters = useAcceptFilters();

  const [mediaType, setMediaType] = useState<MediaType>(MediaType.MOVIE);
  const [yearMin, setYearMin] = useState(2000);
  const [yearMax, setYearMax] = useState(2024);
  const fromYearLabelId = useId();
  const toYearLabelId = useId();

  const handleCreateSession = async () => {
    try {
      const newSession = await createSession.mutateAsync({
        pairId: pair.id,
        data: { mediaType },
      });

      // Immediately propose default filters for now
      await proposeFilters.mutateAsync({
        pairId: pair.id,
        sessionId: newSession.id,
        data: { yearMin, yearMax },
      });

      toast.success(t("sessionStarted"));
    } catch {
      toast.error(t("sessionStartFailed"));
    }
  };

  const handleAcceptFilters = async () => {
    if (!session) {
      return;
    }
    try {
      await acceptFilters.mutateAsync({
        pairId: pair.id,
        sessionId: session.id,
      });
      toast.success(t("filtersAccepted"));
    } catch {
      toast.error(t("filtersAcceptFailed"));
    }
  };

  if (isLoading) {
    return <div>{t("sessionLoading")}</div>;
  }

  // Active Swiping Session
  if (session?.status === SessionStatus.ACTIVE) {
    return (
      <SwipeScreen
        pairId={pair.id}
        sessionId={session.id}
        mediaType={session.media_type}
        onExit={onExit}
        isPartnerOnline={isUserOnline(pair.otherUser.id)}
        isPartnerTyping={pairEvents.isPartnerTyping}
        partnerActivity={pairEvents.partnerActivity}
      />
    );
  }

  // Session Setup / Waiting
  return (
    <div className="flex flex-col gap-6 rounded-xl bg-secondary/20 p-8 backdrop-blur-sm">
      <div className="text-center">
        <h2 className="mb-2 font-bold text-2xl">
          {t("sessionWith", { name: pair.otherUser.name })}
        </h2>
        <p className="text-muted-foreground">{t("findSomething")}</p>
      </div>

      {!session ? (
        <div className="flex flex-col gap-4">
          <div className="space-y-2">
            <div className="flex flex-col space-y-1">
              <p className="font-medium text-sm">{t("whatToWatch")}</p>
              <div className="flex gap-4">
                <Button
                  onClick={() => setMediaType(MediaType.MOVIE)}
                  customVariant={
                    mediaType === MediaType.MOVIE ? "filled" : "secondary"
                  }
                  className="flex-1 py-3"
                >
                  {t("movies")}
                </Button>
                <Button
                  onClick={() => setMediaType(MediaType.TV)}
                  customVariant={
                    mediaType === MediaType.TV ? "filled" : "secondary"
                  }
                  className="flex-1 py-3"
                >
                  {t("tvShows")}
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <p id={fromYearLabelId} className="font-medium text-sm">
                {t("fromYear")}
              </p>
              <Select
                labelId={fromYearLabelId}
                options={Array.from({ length: 50 }, (_, i) => ({
                  value: String(2024 - i),
                  label: String(2024 - i),
                }))}
                value={String(yearMin)}
                label={String(yearMin)}
                onChange={e => setYearMin(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <p id={toYearLabelId} className="font-medium text-sm">
                {t("toYear")}
              </p>
              <Select
                labelId={toYearLabelId}
                options={Array.from({ length: 50 }, (_, i) => ({
                  value: String(2024 - i),
                  label: String(2024 - i),
                }))}
                value={String(yearMax)}
                label={String(yearMax)}
                onChange={e => setYearMax(Number(e.target.value))}
              />
            </div>
          </div>

          <Button
            onClick={handleCreateSession}
            disabled={createSession.isPending || proposeFilters.isPending}
            customVariant="filled"
            className="mt-4 py-3 font-bold text-lg"
          >
            {createSession.isPending ? t("starting") : t("startSwiping")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 py-8">
          <div className="animate-pulse text-6xl">⏳</div>
          <div className="text-center">
            <h3 className="font-bold text-xl">{t("waitingForPartner")}</h3>
            <p className="mt-2 text-muted-foreground">
              {session.filters_proposed_at
                ? t("waitingForFilters")
                : t("settingUp")}
            </p>
          </div>

          {/* Only the partner who did not create the session accepts the filters. */}
          {session.status === SessionStatus.FILTER_PENDING &&
            session.created_by_user_id === pair.otherUser.id && (
              <Button
                onClick={handleAcceptFilters}
                disabled={acceptFilters.isPending}
                className="bg-green-500 px-8 py-3 text-white shadow-lg hover:bg-green-600"
              >
                {t("acceptFiltersStart")}
              </Button>
            )}

          <Button
            onClick={onExit}
            variant="text"
            className="text-muted-foreground"
          >
            {t("cancel")}
          </Button>
        </div>
      )}
    </div>
  );
};
