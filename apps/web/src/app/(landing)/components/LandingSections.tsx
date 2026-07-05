import type { SvgIconComponent } from "@mui/icons-material";
import CollectionsBookmarkIcon from "@mui/icons-material/CollectionsBookmark";
import DevicesIcon from "@mui/icons-material/Devices";
import FavoriteIcon from "@mui/icons-material/Favorite";
import StarIcon from "@mui/icons-material/Star";

import { CustomLink } from "@/components/common";

// NOTE: marketing copy is intentionally hardcoded (English) for now — these
// strings should be moved into next-intl (landing.*) before a UA launch.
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

const REVIEWS: { img: number; name: string; quote: string }[] = [
  {
    img: 8,
    name: "Maya & Theo",
    quote:
      "We used to spend 30 minutes just picking. Now we swipe for two minutes and the match makes the call for us.",
  },
  {
    img: 32,
    name: "Jordan P.",
    quote:
      "The shared library is the killer feature. I finally stopped re-adding films my partner already watched.",
  },
  {
    img: 15,
    name: "Sam & Alex",
    quote:
      "Works exactly the same on my phone and our TV browser. Setup took under a minute — now it's our Friday ritual.",
  },
];

export const LandingSections = () => {
  return (
    <>
      {/* Features */}
      <section className="laptopL:py-24 py-16">
        <h2 className="laptopM:mb-14 mb-10 text-center font-technovier laptopM:text-4xl text-3xl text-foreground uppercase tracking-wider">
          One app for the whole watch night
        </h2>
        <div className="grid laptop:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-[var(--radius-lg)] border border-hairline bg-surface p-6 backdrop-blur-sm"
            >
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] bg-bg-icon text-link">
                <Icon />
              </span>
              <h3 className="mb-2 font-semibold text-foreground text-xl">
                {title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="laptopL:py-16 py-8">
        <h2 className="laptopM:mb-14 mb-10 text-center font-technovier laptopM:text-4xl text-3xl text-foreground uppercase tracking-wider">
          Loved by movie nights
        </h2>
        <div className="grid laptop:grid-cols-3 gap-6">
          {REVIEWS.map(({ img, name, quote }) => (
            <div
              key={name}
              className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-hairline bg-surface p-6"
            >
              <div className="flex gap-0.5 text-rating-star">
                {Array.from({ length: 5 }).map((_, i) => (
                  <StarIcon key={i} fontSize="small" />
                ))}
              </div>
              <p className="text-foreground leading-relaxed">"{quote}"</p>
              <div className="mt-auto flex items-center gap-3">
                <img
                  src={`https://i.pravatar.cc/80?img=${img}`}
                  alt={name}
                  className="h-10 w-10 rounded-full object-cover"
                />
                <span className="font-semibold text-foreground">{name}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA band */}
      <section className="py-16">
        <div
          className="relative overflow-hidden rounded-[var(--radius-xl)] laptopM:p-16 p-10 text-center shadow-[var(--shadow-lg)]"
          style={{
            background:
              "linear-gradient(120deg, var(--primary), var(--link-color))",
          }}
        >
          <h2 className="font-technovier laptopM:text-5xl text-3xl text-white uppercase tracking-wider">
            Your next movie night is one swipe away
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-white/85">
            Create a free account, invite your partner, and let Cinematik settle
            the debate tonight.
          </p>
          <CustomLink
            href="/sign-up"
            className="motion-safe:hover:-translate-y-0.5 mt-8 inline-flex rounded-[var(--radius-md)] bg-white px-8 py-3 font-semibold text-primary shadow-[var(--shadow-sm)] transition-transform duration-[var(--hover-transition)] ease-[var(--hover-time-function)]"
          >
            Get started free
          </CustomLink>
        </div>
      </section>
    </>
  );
};
