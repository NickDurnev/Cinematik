"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

const companyLogos = [
  {
    src: "/icons/Paramount_Pictures_Corporation_logo.svg",
    width: 150,
    height: 90,
    alt: "Paramount Pictures Logo",
  },
  {
    src: "/icons/21 Century Fox.svg",
    width: 140,
    height: 115,
    alt: "21 Century Fox Logo",
  },
  {
    src: "/icons/Universal_Pictures_logo.svg",
    width: 150,
    height: 110,
    alt: "Universal Pictures Logo",
  },
  {
    src: "/icons/Disney_wordmark.svg",
    width: 150,
    height: 80,
    alt: "Disney Logo",
  },
  {
    src: "/icons/Marvel_Studios_2016_logo.svg",
    width: 250,
    height: 60,
    alt: "Marvel Studios Logo",
  },
];

export const Companies = () => {
  const tHome = useTranslations("landing.home");
  const tUniversal = useTranslations("universal");

  return (
    <section className="py-12">
      <p className="mb-6 text-center text-[0.82rem] text-muted-foreground uppercase tracking-[0.14em]">
        {`${tUniversal("movies")} ${tHome("companiesTitle")}`}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-8 opacity-60">
        {companyLogos.map(logo => (
          <Image
            key={logo.src}
            src={logo.src}
            alt={logo.alt}
            width={logo.width}
            height={logo.height}
          />
        ))}
      </div>
    </section>
  );
};
