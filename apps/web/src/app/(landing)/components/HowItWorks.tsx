"use client";

import { useState } from "react";
import { useInView } from "react-intersection-observer";

import { PhoneMock } from "./PhoneMock";
import { Reveal } from "./Reveal";

const STEPS = [
  {
    n: "STEP 01",
    title: "Invite & sync",
    body: "Send your partner a code. You're both looking at the exact same deck of titles, in real time.",
  },
  {
    n: "STEP 02",
    title: "Swipe together",
    body: "Like the ones you'd actually watch, skip the rest. Tuned to both of your tastes as you go.",
  },
  {
    n: "STEP 03",
    title: "Match & watch",
    body: "The second you both like the same title, Cinematik celebrates the match and saves it to your shared library.",
  },
] as const;

export const HowItWorks = () => {
  const [active, setActive] = useState<0 | 1 | 2>(0);

  return (
    <section id="how" className="relative py-20">
      <Reveal className="mx-auto mb-14 max-w-xl text-center">
        <span className="inline-flex items-center gap-2 font-bold text-[0.78rem] text-primary uppercase tracking-[0.22em]">
          <span className="inline-block h-0.5 w-6 bg-rating-star" />
          Three steps
        </span>
        <h2 className="mt-4 text-balance font-technovier text-[clamp(2rem,4.5vw,3.3rem)] text-foreground uppercase tracking-wide">
          How movie night gets decided
        </h2>
        <p className="mx-auto mt-4 max-w-[52ch] text-muted-foreground">
          No more “I don’t know, what do you want to watch?” Cinematik turns the
          standoff into a two-minute game you play together.
        </p>
      </Reveal>

      {/* Desktop: pinned phone + scrolling steps */}
      <div className="hidden grid-cols-2 items-start gap-16 lg:grid">
        <div className="sticky top-[calc(66px+2rem)] flex h-[calc(100vh-66px-4rem)] items-center justify-center">
          <PhoneMock active={active} />
        </div>
        <div>
          {STEPS.map((s, i) => (
            <StepBlock
              key={s.n}
              step={s}
              index={i}
              onEnter={() => setActive(i as 0 | 1 | 2)}
              active={active === i}
            />
          ))}
        </div>
      </div>

      {/* Mobile: static phone then simple step cards */}
      <div className="lg:hidden">
        <div className="mb-8 flex justify-center">
          <PhoneMock active={2} />
        </div>
        <div className="flex flex-col gap-4">
          {STEPS.map(s => (
            <div
              key={s.n}
              className="rounded-2xl border border-hairline bg-surface p-6 backdrop-blur-sm"
            >
              <div className="font-technovier text-primary text-sm tracking-widest">
                {s.n}
              </div>
              <h3 className="my-2 text-foreground text-xl uppercase tracking-wide">
                {s.title}
              </h3>
              <p className="text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/** A full-height step block that reports when it reaches viewport center. */
const StepBlock = ({
  step,
  index,
  onEnter,
  active,
}: {
  step: (typeof STEPS)[number];
  index: number;
  onEnter: () => void;
  active: boolean;
}) => {
  const { ref } = useInView({
    rootMargin: "-45% 0px -45% 0px",
    onChange: inView => inView && onEnter(),
  });

  return (
    <div ref={ref} className="flex min-h-[70vh] items-center">
      <div
        className={`rounded-2xl border p-8 backdrop-blur-sm transition-all duration-300 ${
          active
            ? "translate-x-1.5 border-primary bg-[color:var(--surface-solid)] opacity-100 shadow-[var(--shadow-sm)]"
            : "border-hairline bg-surface opacity-50"
        }`}
      >
        <div className="font-technovier text-primary text-sm tracking-widest">
          {step.n}
        </div>
        <h3 className="my-2 text-2xl text-foreground uppercase tracking-wide">
          {step.title}
        </h3>
        <p className="text-muted-foreground">{step.body}</p>
        <span className="sr-only">{index + 1}</span>
      </div>
    </div>
  );
};
