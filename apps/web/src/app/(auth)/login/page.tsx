"use client";

import { Box, Paper } from "@mui/material";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { AnimatedPage, Button, CustomLink } from "@/components/common";
import { GoogleLogin } from "@/components/landing";
import { useLoginUser } from "@/services/user/query-hooks";
import { ILoginFormSchema } from "@/services/user/schemas";

import { LoginForm } from "../components";

const LoginPage = () => {
  const router = useRouter();
  const t = useTranslations("landing.auth");

  const { mutate: loginUser, isPending: isLoginPending } = useLoginUser();

  const handleSubmit = (data: ILoginFormSchema) => {
    loginUser(data, {
      onSuccess: () => {
        router.replace("/app/home");
      },
      onError: error => {
        toast.error(error?.message);
      },
    });
  };

  return (
    <AnimatedPage>
      <Box className="form-container" sx={{ fontFamily: "var(--font-muller)" }}>
        <Paper
          elevation={0}
          className="z-10 w-full laptop:max-w-[440px] max-w-[350px] tablet:max-w-[400px] rounded-2xl border border-hairline laptop:p-10 p-6 tablet:p-8"
          sx={{
            background: "var(--surface-solid)",
          }}
        >
          <h3 className="mb-6 text-center font-technovier laptop:text-[36px] text-[28px] tracking-wide">
            {t("login")}
          </h3>
          <LoginForm onSubmit={handleSubmit} isLoading={isLoginPending} />

          <div className="mt-3 text-center">
            <CustomLink href="/forgot-password" passHref>
              <Button customVariant="ghost" sx={{ fontSize: 14 }}>
                {t("forgotPassword")}?
              </Button>
            </CustomLink>
          </div>

          <GoogleLogin
            divider={
              <div className="my-5 flex items-center gap-3 text-muted-foreground text-xs uppercase tracking-wider">
                <span className="h-px flex-1 bg-hairline" />
                {t("or")}
                <span className="h-px flex-1 bg-hairline" />
              </div>
            }
          />

          <p className="mt-6 text-center text-muted-foreground text-sm">
            {t("notAccount")}?{" "}
            <CustomLink href="/sign-up" className="font-semibold text-link">
              {t("signUp")}
            </CustomLink>
          </p>
        </Paper>
      </Box>
    </AnimatedPage>
  );
};

export default LoginPage;
