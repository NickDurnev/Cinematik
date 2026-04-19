import Image from "next/image";

import { CustomLink } from "../common";
import Navigation from "./Navigation";

export const AppBar = () => {
  return (
    <header className="fixed tablet:relative bottom-0 tablet:bottom-auto left-0 z-30 h-[50px] tablet:h-auto tablet:laptopL:w-[120px] tablet:laptopM:w-[90px] tablet:w-[80px] w-full bg-nav-bar-bg pb-[env(safe-area-inset-bottom)] tablet:pb-0 shadow-[0_-4px_24px_rgba(0,0,0,0.12)] tablet:shadow-[4px_0_24px_rgba(0,0,0,0.08)] backdrop-blur-[14px] dark:shadow-[0_-4px_28px_rgba(0,0,0,0.45)] dark:tablet:shadow-[4px_0_28px_rgba(0,0,0,0.35)]">
      <div className="tablet:sticky tablet:top-0 tablet:left-0 h-full w-full laptopL:py-7 tablet:py-6">
        <CustomLink href="/app/home">
          <Image
            src="/icons/Logo.svg"
            alt="Logo"
            width={40}
            height={40}
            className="mx-auto tablet:block hidden h-[40px] tablet:h-[75px] tablet:w-[75px] w-[40px]"
          />
        </CustomLink>
        <Navigation />
      </div>
    </header>
  );
};
