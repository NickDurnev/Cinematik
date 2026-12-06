import Image from "next/image";
import Link from "next/link";

import { GenreBanner } from "@/components/common";

export default function NotFound() {
  return (
    <main className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden p-8 text-center">
      <GenreBanner bannerKey="crime" fill />
      <div
        aria-hidden
        className="absolute inset-0 z-[1]"
        style={{
          background:
            "radial-gradient(80% 80% at 50% 40%, transparent 20%, var(--background) 92%), linear-gradient(0deg, var(--background), transparent 70%)",
          opacity: 0.94,
        }}
      />

      <div className="relative z-[2] max-w-lg">
        <Image
          src="/icons/Logo.svg"
          alt="Cinematik"
          width={56}
          height={56}
          className="mx-auto mb-6 h-14 w-auto"
        />
        <p
          className="font-technovier text-[clamp(5rem,20vw,11rem)] leading-none"
          style={{
            background:
              "linear-gradient(135deg, var(--foreground), var(--link-color))",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          404
        </p>
        <h1 className="mt-2 font-technovier text-2xl text-foreground uppercase">
          This scene didn't make the cut
        </h1>
        <p className="mt-3 text-muted-foreground">
          The page you're looking for has left the building — maybe it was
          re-cut, renamed, or never existed.
        </p>
        <Link
          href="/app/home"
          className="motion-safe:hover:-translate-y-0.5 mt-7 inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-primary px-6 py-3 font-semibold text-white shadow-[var(--shadow-sm)] transition-[background-color,transform] duration-[var(--hover-transition)] ease-[var(--hover-time-function)] hover:bg-bg-element-hover"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
