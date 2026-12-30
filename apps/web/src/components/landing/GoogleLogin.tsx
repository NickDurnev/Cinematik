"use client";

import GoogleIcon from "@mui/icons-material/Google";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "react-toastify";

import { Button } from "@/components/common";
import { useSocialLoginUser } from "@/services/user/query-hooks";
import type {
  IGoogleCodeClientError,
  IGoogleCodeResponse,
} from "@/types/google-identity";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const GOOGLE_SCRIPT_URL = "https://accounts.google.com/gsi/client";
const GOOGLE_SCOPE = "openid email profile";

type Props = {
  /** Shown above the button, only while the button area is shown. */
  divider?: ReactNode;
};

type ButtonProps = Props & {
  clientId: string;
};

const GoogleSignInButton = ({ clientId, divider }: ButtonProps) => {
  const t = useTranslations("landing.auth");
  const router = useRouter();
  const [isScriptReady, setIsScriptReady] = useState(false);
  const [isScriptFailed, setIsScriptFailed] = useState(false);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const { mutate: socialLoginUser, isPending } = useSocialLoginUser();

  const handleCode = ({ code, error }: IGoogleCodeResponse) => {
    setIsPopupOpen(false);
    // The user refused the consent: nothing to report.
    if (error === "access_denied") {
      return;
    }
    if (!code) {
      toast.error(t("googleSignInFailed"));
      return;
    }
    socialLoginUser(
      { code },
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

  const handleCodeClientError = ({ type }: IGoogleCodeClientError) => {
    setIsPopupOpen(false);
    // The user closed the popup: nothing to report.
    if (type === "popup_closed") {
      return;
    }
    toast.error(t("googleSignInFailed"));
  };

  const handleClick = () => {
    const oauth2 = window.google?.accounts.oauth2;
    if (!oauth2) {
      toast.error(t("googleSignInFailed"));
      return;
    }
    setIsPopupOpen(true);
    oauth2
      .initCodeClient({
        client_id: clientId,
        scope: GOOGLE_SCOPE,
        ux_mode: "popup",
        callback: handleCode,
        error_callback: handleCodeClientError,
      })
      .requestCode();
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
        onReady={() => setIsScriptReady(true)}
        onError={() => setIsScriptFailed(true)}
      />
      <Button
        onClick={handleClick}
        customVariant="secondary"
        disabled={!isScriptReady || isPopupOpen}
        className="w-full"
        sx={{ fontSize: 16, padding: "12px 20px" }}
        loading={isPending}
        loadingPosition="start"
        startIcon={<GoogleIcon />}
      >
        {t("continueWithGoogle")}
      </Button>
    </>
  );
};

/**
 * The Google sign-in button with its divider. The button opens the Google
 * sign-in popup and sends the code that Google returns to the API. Renders
 * nothing when no Google client id is configured or the Google script does
 * not load.
 */
export const GoogleLogin = ({ divider }: Props) => {
  if (!GOOGLE_CLIENT_ID) {
    return null;
  }
  return <GoogleSignInButton clientId={GOOGLE_CLIENT_ID} divider={divider} />;
};
