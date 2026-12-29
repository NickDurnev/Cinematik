"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect } from "react";

import {
  showAppNotificationToast,
  showMatchToast,
  showPairRequestAcceptedToast,
} from "@/components/common/Toast";
import { useWebSocket } from "@/hooks/useWebSocket";
import { consumeOwnAction } from "@/services/pairs/own-actions";
import type { WebSocketEvent } from "@/types/websocket";

const PAIRS_PATH = "/app/pairs";

export function GlobalNotificationListener() {
  const router = useRouter();
  const t = useTranslations("app.pairs");
  const ws = useWebSocket();

  const goToPairs = useCallback(() => {
    router.push(PAIRS_PATH);
  }, [router]);

  useEffect(() => {
    const unsubSessionCreated = ws.onSessionCreated(
      ({ data }: WebSocketEvent<{ pair_id?: string; pairId?: string }>) => {
        const pairId = data.pair_id ?? data.pairId;
        // This tab created the session: no toast for its own action.
        if (pairId && consumeOwnAction("session-created", pairId)) {
          return;
        }
        showAppNotificationToast(
          {
            title: t("notificationSessionCreated"),
            message: t("notificationSessionCreatedMessage"),
            onGoToPairs: goToPairs,
            closeLabel: t("toastClose"),
            goToPairsLabel: t("toastGoToPairs"),
          },
          { onClick: goToPairs },
        );
      },
    );

    const unsubFiltersProposed = ws.onFiltersProposed(
      ({ data }: WebSocketEvent<{ session: { pair_id: string } }>) => {
        if (consumeOwnAction("filters-proposed", data.session.pair_id)) {
          return;
        }
        showAppNotificationToast(
          {
            title: t("notificationFiltersProposed"),
            message: t("notificationFiltersProposedMessage"),
            onGoToPairs: goToPairs,
            closeLabel: t("toastClose"),
            goToPairsLabel: t("toastGoToPairs"),
          },
          { onClick: goToPairs },
        );
      },
    );

    const unsubFiltersAccepted = ws.onFiltersAccepted(
      ({ data }: WebSocketEvent<{ session: { pair_id: string } }>) => {
        if (consumeOwnAction("filters-accepted", data.session.pair_id)) {
          return;
        }
        showAppNotificationToast(
          {
            title: t("notificationFiltersAccepted"),
            message: t("notificationFiltersAcceptedMessage"),
            onGoToPairs: goToPairs,
            closeLabel: t("toastClose"),
            goToPairsLabel: t("toastGoToPairs"),
          },
          { onClick: goToPairs },
        );
      },
    );

    const unsubSessionEnded = ws.onSessionEnded(
      ({ data }: WebSocketEvent<{ pair_id: string }>) => {
        if (consumeOwnAction("session-ended", data.pair_id)) {
          return;
        }
        showAppNotificationToast(
          {
            title: t("notificationSessionEnded"),
            message: t("notificationSessionEndedMessage"),
            onGoToPairs: goToPairs,
            closeLabel: t("toastClose"),
            goToPairsLabel: t("toastGoToPairs"),
          },
          { onClick: goToPairs },
        );
      },
    );

    const unsubMatchFound = ws.onMatchFound(
      ({
        data,
      }: WebSocketEvent<{
        id: string;
        title: string;
        poster_path: string | null;
      }>) => {
        // The swiper who completes the match also gets the REST answer toast
        // (SwipeScreen); both use the match id as toastId, so one toast shows.
        showMatchToast(
          {
            heading: t("matchToastTitle"),
            body: t("matchToastBody", { title: data.title }),
            closeLabel: t("toastClose"),
            poster_path: data.poster_path,
          },
          { onClick: goToPairs, toastId: data.id },
        );
      },
    );

    const unsubPairRequestResponse = ws.onPairRequestResponse(
      ({ data }: WebSocketEvent<{ accepted: boolean }>) => {
        if (data.accepted) {
          showPairRequestAcceptedToast(
            {
              heading: t("pairRequestAcceptedTitle"),
              body: t("pairRequestAcceptedMessage"),
              closeLabel: t("toastClose"),
            },
            { onClick: goToPairs },
          );
        }
      },
    );

    return () => {
      unsubSessionCreated();
      unsubFiltersProposed();
      unsubFiltersAccepted();
      unsubSessionEnded();
      unsubMatchFound();
      unsubPairRequestResponse();
    };
  }, [ws, t, goToPairs]);

  return null;
}
