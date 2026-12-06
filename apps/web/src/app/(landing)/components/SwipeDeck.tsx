"use client";

import { clsx } from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { useLandingReducedMotion } from "./motion";
import { PosterCard } from "./PosterCard";
import { POSTERS } from "./posters";

/** Auto-playing stack of poster cards that alternates like/nope swipes and
 *  celebrates a "match" on every other cycle. Static under reduced motion. */
export const SwipeDeck = ({ className }: { className?: string }) => {
  const reduce = useLandingReducedMotion();
  const [queue, setQueue] = useState(POSTERS);
  const [step, setStep] = useState(0);
  const [leaving, setLeaving] = useState<null | "like" | "nope">(null);
  const [match, setMatch] = useState(false);

  useEffect(() => {
    if (reduce) {
      return;
    }
    let t: ReturnType<typeof setTimeout>;
    const run = () => {
      const isMatch = step % 2 === 1;
      setLeaving(isMatch ? "like" : "nope");
      if (isMatch) {
        t = setTimeout(() => setMatch(true), 260);
      }
      t = setTimeout(
        () => {
          setMatch(false);
          setLeaving(null);
          setQueue(q => [...q.slice(1), q[0]]);
          setStep(s => s + 1);
        },
        isMatch ? 1650 : 1100,
      );
    };
    const interval = setTimeout(run, step === 0 ? 900 : 0);
    return () => {
      clearTimeout(interval);
      clearTimeout(t);
    };
  }, [step, reduce]);

  const visible = queue.slice(0, 4);

  return (
    <div
      aria-hidden="true"
      className={clsx(
        "relative mx-auto h-[470px] w-[min(360px,82vw)]",
        className,
      )}
    >
      {visible.map((poster, i) => {
        const isTop = i === 0;
        const leavingTransform =
          isTop && leaving
            ? {
                x: leaving === "like" ? 150 : -150,
                y: -40,
                rotate: leaving === "like" ? 16 : -16,
                opacity: 0,
              }
            : {
                x: 0,
                y: i * 10,
                rotate: 0,
                opacity: i > 3 ? 0 : 1,
                scale: 1 - i * 0.03,
              };
        return (
          <motion.div
            key={poster.id}
            className="absolute inset-0"
            style={{ zIndex: visible.length - i }}
            initial={false}
            animate={
              reduce ? { y: i * 10, scale: 1 - i * 0.03 } : leavingTransform
            }
            transition={{ duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <PosterCard poster={poster} className="h-full w-full" />
            {isTop && !reduce && (
              <>
                <span
                  className={`absolute top-5 left-5 rotate-[-14deg] rounded-lg border-[#37d38a] border-[3px] px-3 py-1 font-technovier text-[#37d38a] text-lg uppercase tracking-wide transition-opacity ${leaving === "like" ? "opacity-100" : "opacity-0"}`}
                >
                  Like
                </span>
                <span
                  className={`absolute top-5 right-5 rotate-[14deg] rounded-lg border-[#ff5d6c] border-[3px] px-3 py-1 font-technovier text-[#ff5d6c] text-lg uppercase tracking-wide transition-opacity ${leaving === "nope" ? "opacity-100" : "opacity-0"}`}
                >
                  Nope
                </span>
              </>
            )}
          </motion.div>
        );
      })}

      <AnimatePresence>
        {match && (
          <motion.div
            className="absolute inset-0 z-30 grid place-items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="rounded-[var(--radius-xl)] border border-hairline bg-surface-solid p-6 text-center shadow-[var(--shadow-lg)]"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
            >
              <div className="text-4xl">💛</div>
              <div className="mt-1 font-technovier text-rating-star text-xl uppercase tracking-wide">
                It&apos;s a match!
              </div>
              <small className="mt-1 block text-muted-foreground">
                You both want to watch this
              </small>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="-bottom-5 absolute inset-x-0">
        <p className="-bottom-11 absolute inset-x-0 text-center text-[0.82rem] text-muted-foreground">
          You swipe · your partner swipes · Cinematik finds the overlap
        </p>
      </div>
    </div>
  );
};
