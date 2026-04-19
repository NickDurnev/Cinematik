"use client";

import { AppBar, AppHeader, Container } from "@/components/app";
import {
  GlobalNotificationListener,
  NotificationListener,
} from "@/components/app/pairs";

import { AppRouteMotion } from "./AppRouteMotion";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppRouteMotion>
      <section className="relative mx-auto flex min-h-[100dvh] w-full max-w-full flex-row overflow-x-clip bg-gradient-to-b from-grad-light to-grad-dark text-center text-foreground shadow-[var(--theme-box-shadow)] [&>h1]:mb-2.5 [&>h1]:text-foreground [&>h2]:mb-2.5 [&>h2]:text-foreground">
        <GlobalNotificationListener />
        <NotificationListener />
        <AppBar />
        <Container>
          <AppHeader />
          {children}
        </Container>
      </section>
    </AppRouteMotion>
  );
}
