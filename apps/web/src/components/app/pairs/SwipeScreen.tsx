"use client";

import CloseIcon from "@mui/icons-material/Close";
import FavoriteIcon from "@mui/icons-material/Favorite";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "react-toastify";

import { ContentCard } from "@/components/app/ContentCard";
import { Button } from "@/components/common";
import {
  useEndSession,
  useNextContent,
  useRecordSwipe,
} from "@/services/pairs/query-hooks";
import { IMovie } from "@/types/movie";
import { MediaType, SwipeDirection } from "@/types/pairs";
import type { PartnerSwipedEvent } from "@/types/websocket";
import { SPRING, useMotionSafe } from "@/utils/motion";

interface SwipeScreenProps {
  pairId: string;
  sessionId: string;
  // The media type of the session (session.media_type in SessionView).
  mediaType: MediaType;
  onExit: () => void;
  // Whether the partner is connected to the app (usePresence in SessionView).
  isPartnerOnline: boolean;
  // Typing and swipe activity in the pair room (usePairEvents in SessionView).
  isPartnerTyping: boolean;
  partnerActivity: PartnerSwipedEvent | null;
}

const SWIPE_THRESHOLD = 100;

export const SwipeScreen = ({
  pairId,
  sessionId,
  mediaType,
  onExit,
  isPartnerOnline,
  isPartnerTyping,
  partnerActivity,
}: SwipeScreenProps) => {
  const t = useTranslations("app.pairs");
  const router = useRouter();
  const { reduce } = useMotionSafe();

  // Live drag → rotate + LIKE/NOPE overlay opacity
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-15, 0, 15]);
  const likeOpacity = useTransform(x, [30, 130], [0, 1]);
  const nopeOpacity = useTransform(x, [-130, -30], [1, 0]);

  // Data fetching
  const { data: content, refetch: fetchNext } = useNextContent(sessionId);
  const recordSwipe = useRecordSwipe();
  const endSession = useEndSession();

  // Recenter the card whenever a new title loads.
  useEffect(() => {
    x.set(0);
  }, [x]);

  const triggerSwipe = async (swipeDir: SwipeDirection) => {
    if (!content || recordSwipe.isPending) {
      return;
    }

    const target = swipeDir === SwipeDirection.RIGHT ? 520 : -520;
    if (reduce) {
      x.set(target);
    } else {
      await animate(x, target, SPRING).finished;
    }

    try {
      const result = await recordSwipe.mutateAsync({
        sessionId,
        data: { tmdbId: content.id, direction: swipeDir },
      });

      if (result.matched) {
        // match-found reaches this tab too; the same toastId shows one toast.
        toast.success(`${t("match")} 🎉 ${result.match?.title}`, {
          toastId: result.match?.id,
        });
      }
    } catch {
      toast.error(t("swipeFailed"));
    }

    x.set(0);
    fetchNext();
  };

  const handleEndSession = async () => {
    try {
      await endSession.mutateAsync({ pairId, sessionId });
      onExit();
    } catch {
      toast.error(t("sessionEndFailed"));
    }
  };

  if (!content) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <h2 className="font-technovier text-2xl">{t("noMoreContent")}</h2>
        <p className="text-muted-foreground">{t("recommendationsDone")}</p>
        <Button onClick={handleEndSession} customVariant="primary">
          {t("endSession")}
        </Button>
      </div>
    );
  }

  // Convert Content to IMovie for ContentCard
  const movieData = {
    ...content,
    genre_ids: [],
    poster_path: content.posterPath,
    vote_average: content.voteAverage || 0,
    release_date: content.releaseDate || "",
  } as unknown as IMovie;

  const controlsDisabled = recordSwipe.isPending;

  // The session media type picks the details route, not the dates of the title.
  const detailHref = `/app/${
    mediaType === MediaType.TV ? "tv-shows" : "movies"
  }/${content.id}`;

  // A tap (no drag) opens the details page. The session is keyed by the pair in
  // the URL, so navigating back restores this same card via useNextContent.
  const openDetails = () => {
    if (recordSwipe.isPending) {
      return;
    }
    router.push(detailHref);
  };

  return (
    <div className="relative flex min-h-[600px] w-full flex-col items-center justify-center gap-6 overflow-hidden">
      {/* Status header — kept in normal flow so it can't overlap the card */}
      <div className="z-10 flex w-full items-center justify-between rounded-full border border-hairline bg-secondary/60 px-6 py-2 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isPartnerOnline
                ? "bg-success shadow-[0_0_8px_var(--success)] motion-safe:animate-pulse"
                : "bg-muted-foreground"
            }`}
          />
          <span className="font-medium text-sm">
            {isPartnerOnline ? t("partnerOnline") : t("partnerOffline")}
          </span>
          {isPartnerTyping && (
            <span className="ml-2 animate-pulse text-muted-foreground text-xs">
              {t("swiping")}
            </span>
          )}
        </div>

        <Button
          onClick={handleEndSession}
          customVariant="ghost"
          className="text-muted-foreground text-xs hover:text-destructive"
        >
          {t("endSession")}
        </Button>
      </div>

      {/* Partner activity indicator */}
      <AnimatePresence>
        {partnerActivity && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-16 z-20 rounded-full px-4 py-1 font-bold text-sm text-white shadow-[var(--shadow-sm)]"
            style={{
              backgroundColor:
                partnerActivity.direction === SwipeDirection.RIGHT
                  ? "var(--success)"
                  : "var(--destructive)",
            }}
          >
            {t("partner")}{" "}
            {partnerActivity.direction === SwipeDirection.RIGHT
              ? t("liked")
              : t("passed")}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Card stack */}
      <div className="relative h-[465px] w-[310px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={content.id}
            style={{ x, rotate }}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.25 }}
            className="absolute inset-0 cursor-pointer overflow-hidden rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] active:cursor-grabbing"
            drag={reduce ? false : "x"}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.7}
            onTap={openDetails}
            onDragEnd={(_event, info) => {
              if (info.offset.x > SWIPE_THRESHOLD) {
                triggerSwipe(SwipeDirection.RIGHT);
              } else if (info.offset.x < -SWIPE_THRESHOLD) {
                triggerSwipe(SwipeDirection.LEFT);
              }
            }}
          >
            <div className="pointer-events-none h-full w-full">
              <ContentCard data={movieData} metaStyle="gradient" />

              {/* LIKE overlay (drag right) */}
              <motion.div
                style={{
                  opacity: likeOpacity,
                  color: "var(--success)",
                  borderColor: "var(--success)",
                }}
                className="absolute top-6 left-6 z-10 rotate-[-12deg] rounded-lg border-4 px-3 py-1 font-bold text-4xl uppercase"
              >
                {t("liked")}
              </motion.div>

              {/* NOPE overlay (drag left) */}
              <motion.div
                style={{
                  opacity: nopeOpacity,
                  color: "var(--destructive)",
                  borderColor: "var(--destructive)",
                }}
                className="absolute top-6 right-6 z-10 rotate-[12deg] rounded-lg border-4 px-3 py-1 font-bold text-4xl uppercase"
              >
                {t("passed")}
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="flex gap-8">
        <motion.button
          whileHover={reduce ? undefined : { scale: 1.1 }}
          whileTap={reduce ? undefined : { scale: 0.9 }}
          onClick={() => triggerSwipe(SwipeDirection.LEFT)}
          disabled={controlsDisabled}
          aria-label={t("passed")}
          className="flex h-16 w-16 items-center justify-center rounded-full border border-hairline bg-secondary text-destructive shadow-[var(--shadow-sm)] transition-colors hover:bg-destructive/10 disabled:opacity-50"
        >
          <CloseIcon fontSize="large" />
        </motion.button>

        <motion.button
          whileHover={reduce ? undefined : { scale: 1.1 }}
          whileTap={reduce ? undefined : { scale: 0.9 }}
          onClick={() => triggerSwipe(SwipeDirection.RIGHT)}
          disabled={controlsDisabled}
          aria-label={t("liked")}
          className="flex h-16 w-16 items-center justify-center rounded-full border border-hairline bg-secondary text-success shadow-[var(--shadow-sm)] transition-colors hover:bg-success-soft disabled:opacity-50"
        >
          <FavoriteIcon fontSize="large" />
        </motion.button>
      </div>
    </div>
  );
};
