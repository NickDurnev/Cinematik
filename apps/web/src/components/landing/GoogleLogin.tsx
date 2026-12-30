"use client";

import { useRouter } from "next/navigation";
import Script from "next/script";
import { type ReactNode, useRef, useState } from "react";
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

type CredentialHandler = (response: IGoogleCredentialResponse) => void;

/**
 * Google keeps one configuration per page, so `initialize` runs once. Its
 * callback passes the credential to the handler of the button that is mounted.
 */
let isGoogleInitialized = false;
let currentCredentialHandler: CredentialHandler | null = null;

const initializeGoogle = (
  clientId: string,
  onCredential: CredentialHandler,
) => {
  currentCredentialHandler = onCredential;
  if (isGoogleInitialized) {
    return;
  }
  window.google?.accounts.id.initialize({
    client_id: clientId,
    callback: response => currentCredentialHandler?.(response),
  });
  isGoogleInitialized = true;
};

type Props = {
  /** Shown above the button, only while the button area is shown. */
  divider?: ReactNode;
};

type ButtonProps = Props & {
  clientId: string;
};

const GoogleIdentityButton = ({ clientId, divider }: ButtonProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isScriptFailed, setIsScriptFailed] = useState(false);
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
    initializeGoogle(clientId, handleCredential);
    const { clientWidth } = container;
    googleId.renderButton(container, {
      theme: "outline",
      size: "large",
      ...(clientWidth > 0 && {
        width: Math.min(clientWidth, MAX_BUTTON_WIDTH),
      }),
      locale: toGoogleLocale(locale),
    });
  };

  if (isScriptFailed) {
    return null;
  }

  return (
    <>
      {divider}
      <Script
        src={GOOGLE_SCRIPT_URL}
        strategy="afterInteractive"
        onReady={renderButton}
        onError={() => setIsScriptFailed(true)}
      />
      <div ref={containerRef} className="flex min-h-11 w-full justify-center" />
    </>
  );
};

/**
 * The Google sign-in button with its divider. Renders nothing when no Google
 * client id is configured or the Google script does not load.
 */
export const GoogleLogin = ({ divider }: Props) => {
  if (!GOOGLE_CLIENT_ID) {
    return null;
  }
  return <GoogleIdentityButton clientId={GOOGLE_CLIENT_ID} divider={divider} />;
};
