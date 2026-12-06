import { ReactNode } from "react";

import { Footer, LandingBar } from "@/components/landing";

interface IProps {
  children: ReactNode | ReactNode[];
}

const Layout = ({ children }: IProps) => {
  return (
    <div className="landing-shell min-h-screen overflow-x-clip">
      <LandingBar />
      <div className="mx-auto w-full max-w-[1400px] laptopM:px-16 px-6 tablet:px-10 pb-16 tablet:pb-24">
        <main id="main-content">{children}</main>
        <Footer />
      </div>
    </div>
  );
};

export default Layout;
