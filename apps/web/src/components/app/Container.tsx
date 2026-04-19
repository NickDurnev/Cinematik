import { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

export const Container = ({ children }: Props) => {
  return (
    <main
      id="main-content"
      className="flex min-h-0 laptopM:w-[calc(100vw-7.5rem)] tablet:w-[calc(100vw-5rem)] w-full min-w-0 max-w-full flex-1 flex-col tablet:overflow-hidden overflow-x-clip laptopL:px-12 px-3 tablet:px-5 laptopL:pt-4 pt-2 tablet:pt-3 laptopL:pr-10 laptopL:pb-14 pb-[max(3.5rem,calc(52px+env(safe-area-inset-bottom)+0.75rem))] tablet:pb-8"
    >
      {children}
    </main>
  );
};
