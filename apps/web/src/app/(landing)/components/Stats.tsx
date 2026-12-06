"use client";

import { animate, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { useLandingReducedMotion } from "./motion";

type Stat = { to: number; decimals: number; suffix: string; label: string };

const STATS: Stat[] = [
  { to: 2, decimals: 0, suffix: "M+", label: "Titles to match on" },
  { to: 90, decimals: 0, suffix: "s", label: "Avg. time to decide" },
  { to: 4.9, decimals: 1, suffix: "★", label: "Average rating" },
];

export const Stats = () => (
  <section className="py-12">
    <div className="grid gap-6 text-center sm:grid-cols-3">
      {STATS.map(s => (
        <Counter key={s.label} stat={s} />
      ))}
    </div>
  </section>
);

const Counter = ({ stat }: { stat: Stat }) => {
  const reduce = useLandingReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) {
      return;
    }
    if (reduce) {
      setValue(stat.to);
      return;
    }
    const controls = animate(0, stat.to, {
      duration: 1.4,
      ease: [0.2, 0.7, 0.2, 1],
      onUpdate: v => setValue(v),
    });
    return () => controls.stop();
  }, [inView, reduce, stat.to]);

  return (
    <div ref={ref}>
      <div className="bg-[linear-gradient(135deg,var(--primary),var(--rating-star))] bg-clip-text font-technovier text-[clamp(2.6rem,6vw,4.2rem)] text-transparent leading-none [font-variant-numeric:tabular-nums]">
        {value.toFixed(stat.decimals)}
        {stat.suffix}
      </div>
      <div className="mt-2 text-[0.82rem] text-muted-foreground uppercase tracking-[0.14em]">
        {stat.label}
      </div>
    </div>
  );
};
