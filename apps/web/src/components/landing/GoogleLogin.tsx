"use client";

import { useRouter } from "next/navigation";
import Script from "next/script";
import { useRef } from "react";
import { toast } from "react-toastify";

import { useLocale } from "@/hooks/useLocale";
import { useSocialLoginUser } from "@/services/user/query-hooks";
import type { IGoogleCredentialResponse } from "@/types/google-identity";
import { LanguageEnum } from "@/types/user";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const GOOGLE_SCRIPT_URL = "https://accounts.google.com/gsi/client";
/** The widest button that Google renders. */
const MAX_BUTTON_WIDTH = 400;

/** Google names the Ukrainian language `uk`; the app locale is `ua`. */
const toGoogleLocale = (locale: string) =>
  locale === LanguageEnum.UA ? "uk" : locale;

type Props = {
  clientId: string;
};

const GoogleIdentityButton = ({ clientId }: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const router = useRouter();
  const { mutate: socialLoginUser } = useSocialLoginUser();

  const handleCredential = ({ credential }: IGoogleCredentialResponse) => {
    socialLoginUser(
      { id_token: credential },
      {
        onSuccess: () => {
          router.replace("/app/home");
        },
        onError: error => {
          toast.error(error?.message);
        },
      },
    );
  };

  const renderButton = () => {
    const container = containerRef.current;
    const googleId = window.google?.accounts.id;
    if (!container || !googleId) {
      return;
    }
    googleId.initialize({ client_id: clientId, callback: handleCredential });
    googleId.renderButton(container, {
      theme: "outline",
      size: "large",
      width: Math.min(container.clientWidth, MAX_BUTTON_WIDTH),
      locale: toGoogleLocale(locale),
    });
  };

  return (
    <>
      <Script
        src={GOOGLE_SCRIPT_URL}
        strategy="afterInteractive"
        onReady={renderButton}
      />
      <div ref={containerRef} className="flex min-h-11 w-full justify-center" />
    </>
  );
};

/** The Google sign-in button. Renders nothing when no Google client id is configured. */
export const GoogleLogin = () => {
  if (!GOOGLE_CLIENT_ID) {
    return null;
  }
  return <GoogleIdentityButton clientId={GOOGLE_CLIENT_ID} />;
};
