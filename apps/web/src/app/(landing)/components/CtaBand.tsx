import { CustomLink } from "@/components/common";

export const CtaBand = () => (
  <section id="cta" className="py-20">
    <div className="relative overflow-hidden rounded-[28px] p-[clamp(3rem,7vw,5.5rem)] text-center shadow-[var(--shadow-lg)]">
      <div className="absolute inset-0 z-0 bg-[linear-gradient(125deg,#4b5cc0,#6b7fd7_45%,#d9a83c)]" />
      <div className="-right-20 -top-40 absolute z-0 h-[400px] w-[400px] rounded-full bg-[rgba(240,200,92,0.35)] blur-[80px]" />
      <div className="relative z-10">
        <h2 className="font-technovier text-[clamp(2rem,5vw,3.6rem)] text-white uppercase leading-none tracking-wide">
          Your next movie night
          <br />
          is one swipe away
        </h2>
        <p className="mx-auto mt-5 max-w-[46ch] text-lg text-white/90">
          Create a free account, invite your partner, and let Cinematik settle
          the debate tonight.
        </p>
        <CustomLink
          href="/sign-up"
          className="hover:-translate-y-0.5 mt-9 inline-flex rounded-[var(--radius-md)] bg-white px-8 py-3 font-semibold text-primary shadow-[var(--shadow-sm)] transition-transform duration-[var(--hover-transition)] ease-[var(--hover-time-function)]"
        >
          Get started free →
        </CustomLink>
      </div>
    </div>
  </section>
);
