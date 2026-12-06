"use client";

import CollectionsBookmarkIcon from "@mui/icons-material/CollectionsBookmark";
import DevicesIcon from "@mui/icons-material/Devices";
import FavoriteIcon from "@mui/icons-material/Favorite";
import type { SvgIconComponent } from "@mui/icons-material";

import { Reveal } from "./Reveal";

const FEATURES: { icon: SvgIconComponent; title: string; body: string }[] = [
  {
    icon: FavoriteIcon,
    title: "Swipe in sync",
    body: "Invite your partner and swipe the same deck at the same time. When you both like a title, Pairs celebrates the match instantly.",
  },
  {
    icon: CollectionsBookmarkIcon,
    title: "One shared library",
    body: "Favorites and watched history live together. Track what you've seen and what's still waiting for movie night.",
  },
  {
    icon: DevicesIcon,
    title: "Every screen",
    body: "Phone, tablet or laptop — your lists, matches and progress follow you seamlessly, picking up right where you left off.",
  },
];

export const Features = () => (
  <section id="features" className="py-20">
    <Reveal className="mb-14 max-w-2xl">
      <span className="inline-flex items-center gap-2 font-bold text-[0.78rem] text-primary uppercase tracking-[0.22em]">
        <span className="inline-block h-0.5 w-6 bg-rating-star" />
        One app for the whole watch night
      </span>
      <h2 className="mt-4 text-balance font-technovier text-[clamp(2rem,4.5vw,3.3rem)] text-foreground uppercase tracking-wide">
        Everything a shared queue should be
      </h2>
    </Reveal>
    <div className="grid gap-6 md:grid-cols-3">
      {FEATURES.map(({ icon: Icon, title, body }, i) => (
        <Reveal key={title} delay={0.09 * (i + 1)}>
          <div className="group hover:-translate-y-1.5 h-full rounded-[var(--radius-lg)] border border-hairline bg-surface p-8 backdrop-blur-sm transition-all duration-300 hover:border-primary hover:shadow-[var(--shadow-lg)]">
            <span
              className="mb-5 flex items-center justify-center rounded-[var(--radius-md)] bg-bg-icon text-primary"
              style={{ height: 52, width: 52 }}
            >
              <Icon />
            </span>
            <h3 className="mb-2 text-foreground text-xl uppercase tracking-wide">
              {title}
            </h3>
            <p className="text-muted-foreground">{body}</p>
          </div>
        </Reveal>
      ))}
    </div>
  </section>
);
