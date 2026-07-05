import { Metadata } from "next";

import { Companies, Hero, LandingSections } from "@/app/(landing)/components";

export const metadata: Metadata = {
  title: "Home page",
};

const Home = () => {
  return (
    <>
      <Hero />
      <Companies />
      <LandingSections />
    </>
  );
};

export default Home;
