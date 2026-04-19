import Image from "next/image";
import { useTranslations } from "next-intl";

import { AppLink } from "@/app/(landing)/components";

export const Hero = () => {
  const tHome = useTranslations("landing.home");
  const tUniversal = useTranslations("universal");

  return (
    <section className="overflow-x-clip pt-12 pb-10 md:pt-16 xl:pt-[4.375rem]">
      <h1 className="hero-title mb-8 font-technovier text-foreground uppercase tracking-wider md:mb-12">
        {tUniversal("movies")} <br />
        {tHome("heroTitle")}
      </h1>

      <div className="flex flex-col gap-12 lg:flex-row lg:items-end lg:gap-16 xl:gap-24">
        <div className="relative mx-auto min-h-[420px] w-full max-w-full lg:mx-0 lg:min-h-[650px]">
          <div className="-left-[clamp(2rem,12vw,130px)] tablet:-left-[50px] laptopL:-left-[60px] absolute laptopL:top-10 tablet:top-[50px] top-[30px] z-0 h-[302px] laptopL:h-[635px] tablet:h-[445px] laptopL:w-[635px] tablet:w-[445px] w-[302px]">
            <Image
              src="/Splash-min.png"
              alt=""
              width={1266}
              height={1266}
              className="h-full w-full object-contain"
              priority
            />
          </div>
          <div className="absolute top-0 laptop:left-[190px] laptopL:left-[170px] left-[clamp(4rem,28vw,190px)] tablet:left-[100px] z-10 h-[365px] laptopL:h-[580px] tablet:h-[465px] laptopL:w-[900px] tablet:w-[625px] w-[190px]">
            <Image
              src="/IPhone-min.png"
              alt=""
              width={365}
              height={195}
              className="tablet:hidden h-auto w-full max-w-[190px] object-contain"
            />
            <Image
              src="/Ipad-min.png"
              alt=""
              width={1248}
              height={932}
              className="tablet:block hidden laptop:hidden h-auto w-full max-w-[625px] object-contain"
            />
            <Image
              src="/MacBook Pro-min.png"
              alt=""
              width={900}
              height={580}
              className="laptop:block hidden h-auto w-full max-w-[900px] object-contain"
            />
          </div>
        </div>

        <div className="relative z-20 w-full min-w-0 max-w-[350px] self-center lg:self-end">
          <AppLink />
        </div>
      </div>
    </section>
  );
};
