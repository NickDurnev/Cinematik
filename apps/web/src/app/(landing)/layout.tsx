import { ReactNode } from "react";

import { Footer, LandingBar } from "@/components/landing";

interface IProps {
  children: ReactNode | ReactNode[];
}

const Layout = ({ children }: IProps) => {
  return (
    <div className="min-h-screen bg-gradient-to-b from-grad-light to-grad-dark">
      <LandingBar />
      <div className="laptopL:px-[120px] laptopM:px-[110px] px-4 tablet:px-[60px] pb-16 tablet:pb-24">
        <main id="main-content">{children}</main>
        <Footer />
      </div>
    </div>
  );
};

export default Layout;
