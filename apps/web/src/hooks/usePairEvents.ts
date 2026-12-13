import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { pairsKeys } from "@/services/pairs/query-hooks";
import type {
  FiltersAcceptedEvent,
  FiltersProposedEvent,
  MatchFoundEvent,
  PairUserOnlineEvent,
  PartnerSwipedEvent,
  PartnerTypingEvent,
  SessionEvent,
  WebSocketEvent,
} from "@/types/websocket";

import { useWebSocket } from "./useWebSocket";

/**
 * Joins the room `pair:<pairId>` while the pair is open and follows its events.
 * Session state stays server-derived: a session event only invalidates the
 * active-session query, and React Query refetches it.
 */
export function usePairEvents(pairId: string | null) {
  const ws = useWebSocket();
  const queryClient = useQueryClient();
  const [latestMatch, setLatestMatch] = useState<MatchFoundEvent | null>(null);
  const [partnerActivity, setPartnerActivity] =
    useState<PartnerSwipedEvent | null>(null);
  const [isPartnerOnline, setIsPartnerOnline] = useState(false);
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);

  useEffect(() => {
    if (!pairId) {
      return;
    }

    // Join the pair room
    ws.joinPair(pairId);

    const refetchActiveSession = () => {
      queryClient.invalidateQueries({
        queryKey: pairsKeys.sessions.active(pairId),
      });
    };

    // The partner created a session. The event comes once through the pair room
    // and once through the user room; the second invalidation only restarts the
    // same refetch.
    const unsubscribeSessionCreated = ws.onSessionCreated(
      ({ data }: WebSocketEvent<SessionEvent>) => {
        if (data.pair_id === pairId) {
          refetchActiveSession();
        }
      },
    );

    // The partner proposed the filters: the other partner can accept them now.
    const unsubscribeFiltersProposed = ws.onFiltersProposed(
      ({ data }: WebSocketEvent<FiltersProposedEvent>) => {
        if (data.session?.pair_id === pairId) {
          refetchActiveSession();
        }
      },
    );

    // The partner accepted the filters: the creator's session is now active.
    const unsubscribeFiltersAccepted = ws.onFiltersAccepted(
      ({ data }: WebSocketEvent<FiltersAcceptedEvent>) => {
        if (data.session?.pair_id === pairId) {
          refetchActiveSession();
        }
      },
    );

    // The partner ended the session: the active-session query now returns none,
    // so SessionView leaves the swipe screen.
    const unsubscribeSessionEnded = ws.onSessionEnded(
      ({ data }: WebSocketEvent<SessionEvent>) => {
        if (data.pair_id === pairId) {
          refetchActiveSession();
        }
      },
    );

    // Subscribe to events (match toast shown globally by GlobalNotificationListener)
    const unsubscribeMatch = ws.onMatchFound(
      ({ data }: WebSocketEvent<MatchFoundEvent>) => {
        setLatestMatch(data);
      },
    );

    const unsubscribeSwipe = ws.onPartnerSwiped(
      ({ data }: WebSocketEvent<PartnerSwipedEvent>) => {
        setPartnerActivity(data);
        setTimeout(() => setPartnerActivity(null), 3000); // Clear after 3s
      },
    );

    const unsubscribeOnline = ws.onPairUserOnline(
      ({ data }: WebSocketEvent<PairUserOnlineEvent>) => {
        if (data.pairId === pairId) {
          setIsPartnerOnline(true);
        }
      },
    );

    const unsubscribeOffline = ws.onPairUserOffline(
      ({ data }: WebSocketEvent<PairUserOnlineEvent>) => {
        if (data.pairId === pairId) {
          setIsPartnerOnline(false);
        }
      },
    );

    const unsubscribeTyping = ws.onPartnerTyping(
      ({ data }: WebSocketEvent<PartnerTypingEvent>) => {
        setIsPartnerTyping(data.isTyping);
      },
    );

    // Cleanup
    return () => {
      ws.leavePair(pairId);
      unsubscribeSessionCreated();
      unsubscribeFiltersProposed();
      unsubscribeFiltersAccepted();
      unsubscribeSessionEnded();
      unsubscribeMatch();
      unsubscribeSwipe();
      unsubscribeOnline();
      unsubscribeOffline();
      unsubscribeTyping();
    };
  }, [pairId, ws, queryClient]);

  return {
    latestMatch,
    partnerActivity,
    isPartnerOnline,
    isPartnerTyping,
  };
}
