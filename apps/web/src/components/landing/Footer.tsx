import Image from "next/image";
import { useTranslations } from "next-intl";

export const Footer = () => {
  const t = useTranslations("landing");

  return (
    <footer className="w-full border-foreground/10 border-t pt-10 laptopL:pb-[85px] pb-[55px] tablet:pb-[65px]">
        <div className="m-0 flex w-[min(100%,170px)] items-center gap-3">
          {/* Mobile (default) */}
          <Image
            src="/icons/Logo.svg"
            width={42}
            height={48}
            alt="Logo"
            className="tablet:hidden"
          />
          {/* Tablet and up */}
          <Image
            src="/icons/Logo.svg"
            width={58}
            height={65}
            alt="Logo"
            className="tablet:block hidden"
          />
          <p className="font-semibold text-foreground text-xl leading-6 tracking-[0.2em]">
            CINEMATIK
          </p>
        </div>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <p className="font-normal tablet:text-xl text-foreground/90 text-sm leading-4 tablet:leading-5 tracking-widest">
            {t("home.footerTitle")}
          </p>
          <p className="font-normal tablet:text-xl text-foreground/70 text-sm leading-4 tablet:leading-5 tracking-widest">
            {new Date().getFullYear()}
          </p>
        </div>
    </footer>
  );
};
