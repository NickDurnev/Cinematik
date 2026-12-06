import Image from "next/image";
import React from "react";

import { BackButton, CustomLink, GenreBanner } from "@/components/common";

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="grid min-h-[100dvh] tablet:grid-cols-[42%_1fr]">
      {/* Left cinematic panel — hidden on mobile */}
      <aside className="relative tablet:flex hidden flex-col justify-between overflow-hidden p-10">
        <GenreBanner bannerKey="scifi" fill />
        <div
          aria-hidden
          className="absolute inset-0 z-[1]"
          style={{
            background:
              "linear-gradient(160deg, rgba(6,9,20,0.55) 0%, rgba(6,9,20,0.35) 40%, rgba(6,9,20,0.85) 100%)",
          }}
        />
        <CustomLink
          href="/"
          className="relative z-[2] flex items-center gap-2 font-technovier text-2xl text-white"
        >
          <Image
            src="/icons/Logo.svg"
            alt="Cinematik"
            width={44}
            height={44}
            className="h-11 w-auto"
          />
          Cinematik
        </CustomLink>
        <div className="relative z-[2] h-11" />
      </aside>

      {/* Right form area */}
      <main id="main-content" className="relative flex flex-col">
        <nav className="tablet:py-4">
          <BackButton backupUrl="/login" />
        </nav>
        <div className="flex flex-1 flex-col">{children}</div>
      </main>
    </div>
  );
};

export default AuthLayout;
