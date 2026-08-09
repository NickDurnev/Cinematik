"use client";

import Image from "next/image";

import { useLandingReducedMotion } from "./motion";

/** A phone device mockup whose screen shows one of three app states.
 *  Panels crossfade based on `active`. */
export const PhoneMock = ({ active }: { active: 0 | 1 | 2 }) => {
  const reduce = useLandingReducedMotion();

  return (
    <div aria-hidden="true" className="relative">
      <div
        className="-z-0 -translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 h-[340px] w-[340px] rounded-full blur-3xl"
        style={{
          background: "radial-gradient(circle, var(--mesh-a), transparent 68%)",
        }}
      />
      <div
        className={`relative z-10 h-[612px] w-[300px] rounded-[46px] bg-[linear-gradient(155deg,#2b3040,#14171f)] p-[11px] shadow-[var(--shadow-lg),inset_0_1px_1px_rgba(255,255,255,0.14)] ${reduce ? "" : "landing-float"}`}
        style={
          reduce
            ? undefined
            : { animation: "landing-float 6s ease-in-out infinite" }
        }
      >
        <div className="relative h-full w-full overflow-hidden rounded-[36px] bg-[#0a0d18]">
          {/* dynamic island */}
          <div className="-translate-x-1/2 absolute top-3 left-1/2 z-20 h-[26px] w-[88px] rounded-2xl bg-[#05060a]" />
          <div className="absolute inset-0 bg-[radial-gradient(130%_60%_at_50%_-5%,#26305e,#0a0d18_72%)]" />

          {/* in-app top bar */}
          <div className="absolute inset-x-0 top-9 z-[15] flex items-center justify-between px-4 text-[#eef0ff]">
            <span className="flex items-center gap-1.5 font-extrabold text-[0.72rem] uppercase tracking-wide">
              <Image src="/icons/Logo.svg" alt="" width={16} height={18} />
              Cinematik
            </span>
            <span className="flex">
              <i className="-ml-1.5 inline-block h-5 w-5 rounded-full border-[#0a0d18] border-[1.5px] bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)]" />
              <i className="-ml-1.5 inline-block h-5 w-5 rounded-full border-[#0a0d18] border-[1.5px] bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)]" />
            </span>
          </div>

          {/* Screen 0: Invite */}
          <ScreenPanel show={active === 0}>
            <div className="mt-4 text-center text-[#eef0ff]">
              <h4 className="my-1 text-[1.05rem] uppercase tracking-wide">
                Invite your partner
              </h4>
              <div className="my-5 flex items-center justify-center gap-1">
                <div className="grid h-14 w-14 place-items-center rounded-full bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)] text-2xl">
                  🧑
                </div>
                <div className="h-[3px] w-10 bg-[linear-gradient(90deg,#8b9ae8,#f0c85c)]" />
                <div className="grid h-14 w-14 place-items-center rounded-full bg-[linear-gradient(135deg,#8b9ae8,#f0c85c)] text-2xl">
                  👩
                </div>
              </div>
              <div className="mt-4 rounded-[10px] border border-[#8b9ae8]/50 border-dashed bg-[#8b9ae8]/20 p-3 font-mono text-[#a8b4ff] text-xl tracking-[0.4em]">
                MOVIE-42
              </div>
              <div className="mt-4 text-[#8b90ab] text-xs">
                Share the code — you&apos;re in the same room now.
              </div>
            </div>
          </ScreenPanel>

          {/* Screen 1: Swipe */}
          <ScreenPanel show={active === 1}>
            <div className="relative flex-1">
              <div className="absolute inset-x-3 top-1.5 flex justify-between text-[#c3c8e2] text-[0.68rem]">
                <span>You ✓</span>
                <span>
                  Partner <b className="text-[#37d38a]">swiping…</b>
                </span>
              </div>
              <div className="absolute inset-x-3 top-6 bottom-[60px] overflow-hidden rounded-2xl border border-white/12 bg-[radial-gradient(120%_100%_at_40%_10%,#2f6a63,#08131a_72%)]">
                <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,rgba(6,8,16,0.9))] p-4 text-white">
                  <b className="text-base uppercase tracking-wide">
                    Neon Harbor
                  </b>
                  <small className="mt-1 block text-rating-star">
                    ★ 8.4 · Sci-fi thriller
                  </small>
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-1.5 flex justify-center gap-6">
                <div className="grid h-[52px] w-[52px] place-items-center rounded-full border border-white/15 bg-white/5 text-2xl text-[#ff5d6c]">
                  ✕
                </div>
                <div className="grid h-[52px] w-[52px] place-items-center rounded-full border border-white/15 bg-white/5 text-2xl text-[#37d38a]">
                  ♥
                </div>
              </div>
            </div>
          </ScreenPanel>

          {/* Screen 2: Match */}
          <ScreenPanel show={active === 2}>
            <div className="flex flex-1 flex-col items-center justify-center text-center text-[#eef0ff]">
              <div className="text-5xl">💛</div>
              <h4 className="my-2 text-rating-star text-xl uppercase tracking-wide">
                It&apos;s a match!
              </h4>
              <div className="relative mt-2 h-[170px] w-[120px] overflow-hidden rounded-xl bg-[radial-gradient(120%_90%_at_40%_10%,#4a5aa0,#0b1030_72%)] shadow-[0_16px_40px_rgba(0,0,0,0.5)]">
                <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(transparent,rgba(6,8,16,0.9))] p-2 text-left">
                  <b className="text-[0.7rem] uppercase leading-tight">
                    The Last Orbit
                  </b>
                  <small className="block text-[0.62rem] text-rating-star">
                    ★ 8.7 · Adventure
                  </small>
                </div>
              </div>
              <div className="mt-5 rounded-[10px] bg-rating-star px-5 py-2 font-extrabold text-[#191100] text-[0.85rem] uppercase tracking-wide">
                Watch tonight
              </div>
              <div className="mt-3 text-[#c3c8e2] text-xs">
                Added to your shared library
              </div>
            </div>
          </ScreenPanel>
        </div>
      </div>
    </div>
  );
};

/** One crossfading screen inside the phone. */
const ScreenPanel = ({
  show,
  children,
}: {
  show: boolean;
  children: React.ReactNode;
}) => (
  <div
    className={`absolute inset-0 flex flex-col px-4 pt-[3.2rem] pb-4 transition-[opacity,transform] duration-500 ${show ? "opacity-100" : "scale-[1.04] opacity-0"}`}
  >
    {children}
  </div>
);
