"use client";

const WORDS = [
  "Sci-Fi",
  "Comedy",
  "Thriller",
  "Rom-Com",
  "Horror",
  "Documentary",
  "Animation",
  "Drama",
  "Action",
  "Cult Classics",
  "Date Night",
  "Feel-Good",
];

/** Seamless looping strip of genre/mood words (film-reel feel). Duplicated
 *  content + 50% translate keeps the loop seamless. Paused under reduced motion. */
export const Marquee = () => {
  const items = [...WORDS, ...WORDS];
  return (
    <div
      aria-hidden="true"
      className="-translate-x-1/2 relative left-1/2 w-screen overflow-hidden border-hairline border-y bg-[color:var(--surface-solid)] py-4"
    >
      <div
        className="landing-marquee-track inline-flex gap-10 whitespace-nowrap"
        style={{
          animation: "landing-scroll 34s linear infinite",
          willChange: "transform",
        }}
      >
        {items.map((w, i) => (
          <span
            key={`${w}-${i}`}
            className="inline-flex items-center gap-10 font-technovier text-lg text-muted-foreground uppercase tracking-wide"
          >
            {w}
            <span className="text-rating-star text-xs">★</span>
          </span>
        ))}
      </div>
    </div>
  );
};
