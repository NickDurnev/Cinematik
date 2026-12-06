"use client";

import StarIcon from "@mui/icons-material/Star";

import { Reveal } from "./Reveal";

const REVIEWS: { img: number; name: string; role: string; quote: string }[] = [
  {
    img: 8,
    name: "Maya & Theo",
    role: "Friday-night regulars",
    quote:
      "We used to spend 30 minutes just picking. Now we swipe for two minutes and the match makes the call for us.",
  },
  {
    img: 32,
    name: "Jordan P.",
    role: "Serial re-watcher",
    quote:
      "The shared library is the killer feature. I finally stopped re-adding films my partner already watched.",
  },
  {
    img: 15,
    name: "Sam & Alex",
    role: "Long-distance couple",
    quote:
      "Works exactly the same on my phone and our TV browser. Setup took under a minute — now it's our ritual.",
  },
];

export const Testimonials = () => (
  <section id="loved" className="py-20">
    <Reveal className="mx-auto mb-14 max-w-xl text-center">
      <span className="inline-flex items-center gap-2 font-bold text-[0.78rem] text-primary uppercase tracking-[0.22em]">
        <span className="inline-block h-0.5 w-6 bg-rating-star" />
        Loved by movie nights
      </span>
      <h2 className="mt-4 text-balance font-technovier text-[clamp(2rem,4.5vw,3.3rem)] text-foreground uppercase tracking-wide">
        The debate is over
      </h2>
    </Reveal>
    <div className="grid gap-6 md:grid-cols-3">
      {REVIEWS.map(({ img, name, role, quote }, i) => (
        <Reveal key={name} delay={0.09 * (i + 1)}>
          <div className="flex h-full flex-col gap-4 rounded-[var(--radius-lg)] border border-hairline bg-surface p-8 backdrop-blur-sm">
            <div className="flex gap-0.5 text-rating-star">
              {Array.from({ length: 5 }).map((_, s) => (
                <StarIcon key={s} fontSize="small" />
              ))}
            </div>
            <p className="text-foreground text-lg leading-relaxed">“{quote}”</p>
            <div className="mt-auto flex items-center gap-3">
              <img
                src={`https://i.pravatar.cc/80?img=${img}`}
                alt=""
                className="h-10 w-10 rounded-full object-cover"
              />
              <span>
                <b className="block text-foreground">{name}</b>
                <small className="text-muted-foreground">{role}</small>
              </span>
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  </section>
);
