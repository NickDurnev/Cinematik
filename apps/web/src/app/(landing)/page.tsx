import { Metadata } from "next";

import {
  Companies,
  CtaBand,
  Features,
  Hero,
  HowItWorks,
  Marquee,
  Stats,
  Testimonials,
} from "@/app/(landing)/components";

export const metadata: Metadata = {
  title: "Cinematik — Movie night, decided",
};

const Home = () => (
  <>
    <Hero />
    <Marquee />
    <HowItWorks />
    <Features />
    <Stats />
    <Testimonials />
    <Companies />
    <CtaBand />
  </>
);

export default Home;
