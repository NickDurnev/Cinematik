"use client";

import CheckIcon from "@mui/icons-material/Check";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

import { Avatar, Button, CustomLink, Input, Select } from "@/components/common";
import { useUserStore } from "@/hooks/stores";
import { useLocale } from "@/hooks/useLocale";
import { cn } from "@/libs/tailwind-merge";
import { useUpdateUserProfile } from "@/services/user/query-hooks";
import {
  currentPasswordSchema,
  hasNewPassword,
  isCurrentPasswordNeeded,
  isEmailChanged,
  nameSchema,
} from "@/services/user/schemas";
import { getWebSocketService } from "@/services/websocket";
import { Option } from "@/types/general";
import { LanguageEnum } from "@/types/user";
import { addCookie, clearAuthTokens } from "@/utils/cookies";

const ProfilePage = () => {
  const router = useRouter();
  const user = useUserStore(state => {
    return state.user;
  });
  const currentLocale = useLocale();
  const tAuth = useTranslations("landing.auth");
  const tApp = useTranslations("app.profile");
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { mutate: updateUserProfile, isPending: isUpdateUserProfilePending } =
    useUpdateUserProfile();

  const languageOptions: Option[] = [
    { value: LanguageEnum.EN, label: "English" },
    { value: LanguageEnum.UA, label: "Українська" },
  ];

  const form = useForm({
    defaultValues: {
      name: user?.name || "",
      email: user?.email || "",
      language: (currentLocale as LanguageEnum) || LanguageEnum.EN,
      newPassword: "",
      confirmPassword: "",
      currentPassword: "",
    },
    onSubmit: ({ value }) => {
      const emailChanged = isEmailChanged(value.email, user?.email);

      const payload = {
        name: value.name,
        email: value.email,
        ...(hasNewPassword(value.newPassword) && {
          newPassword: value.newPassword,
        }),
        ...(isCurrentPasswordNeeded(value, user?.email) && {
          currentPassword: value.currentPassword,
        }),
      };

      try {
        updateUserProfile(payload, {
          onSuccess: () => {
            addCookie({ name: "NEXT_LOCALE", value: value.language });
            // The saved password fields start empty and untouched again, so
            // the current password field hides until the next change.
            form.resetField("newPassword");
            form.resetField("confirmPassword");
            form.resetField("currentPassword");

            if (emailChanged) {
              toast.info(tAuth("confirmEmailInfo"));

              setTimeout(() => {
                clearAuthTokens();
                // The session has ended: close the socket of the tab, as a
                // sign-out does.
                getWebSocketService().disconnect();
                router.replace("/login");
              }, 3000);
            } else {
              toast.success(tApp("profileUpdated"));
            }
          },
          onError: error => {
            toast.error(error?.message);
          },
        });
      } catch (error) {
        console.error("Failed to update profile:", error);
      }
    },
  });

  const validatePasswordMatch = ({ value }: { value: string }) => {
    const formValues = form.state.values;
    if (formValues.newPassword && formValues.newPassword !== value) {
      return tApp("passwordsDoNotMatch");
    }
    return;
  };

  const validateCurrentPassword = ({ value }: { value: string }) => {
    if (!isCurrentPasswordNeeded(form.state.values, user?.email)) {
      return;
    }
    // The field appears while the user types a new password or an e-mail:
    // it shows an error after the user visited it or tried to send the form.
    const isTouched = form.getFieldMeta("currentPassword")?.isTouched;
    const isSendTried =
      form.state.submissionAttempts > 0 && !form.state.isSubmitted;
    if (!isTouched && !isSendTried) {
      return;
    }
    const result = currentPasswordSchema({
      required: tApp("currentPasswordRequired"),
      tooLong: tApp("currentPasswordTooLong"),
    }).safeParse(value);
    return result.success ? undefined : result.error.issues[0]?.message;
  };

  return (
    <div className="container mx-auto max-w-2xl px-4 py-8">
      {/* Profile header */}
      <div className="mb-6 flex tablet:flex-row flex-col items-center gap-4 rounded-[var(--radius-lg)] border border-hairline bg-surface-solid p-6 tablet:text-left text-center shadow-[var(--shadow-sm)]">
        <Avatar name={user?.name} size={88} />
        <div className="min-w-0">
          <h1 className="truncate font-technovier text-2xl text-foreground">
            {user?.name}
          </h1>
          <p className="truncate text-muted-foreground">{user?.email}</p>
          <div className="mt-3 flex flex-wrap tablet:justify-start justify-center gap-2">
            {[
              { href: "/app/favorites", label: tApp("favorites") },
              { href: "/app/watched", label: tApp("watched") },
              { href: "/app/pairs", label: tApp("pairs") },
            ].map(item => (
              <CustomLink
                key={item.href}
                href={item.href}
                className="inline-flex rounded-full border border-hairline bg-bg-icon px-3 py-1 font-semibold text-link text-sm transition-colors duration-[var(--hover-transition)] hover:border-transparent hover:bg-primary hover:text-white"
              >
                {item.label}
              </CustomLink>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-[var(--radius-lg)] border border-hairline bg-surface-solid p-6 shadow-[var(--shadow-sm)] md:p-8">
        <h2 className="mb-6 font-technovier text-2xl text-foreground">
          {tApp("title")}
        </h2>

        <form
          onSubmit={e => {
            e.preventDefault();
            form.handleSubmit();
          }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <form.Field
              name="name"
              validators={{ onChange: nameSchema, onBlur: nameSchema }}
            >
              {field => (
                <Input
                  label={tApp("name")}
                  value={field.state.value}
                  onChange={e => field.handleChange(e.target.value)}
                  required
                  error={field.state.meta.errors.length > 0}
                  helperText={field.state.meta.errors[0]?.message}
                />
              )}
            </form.Field>

            <form.Field name="email">
              {field => (
                <Input
                  label={tApp("email")}
                  type="email"
                  value={field.state.value}
                  onChange={e => field.handleChange(e.target.value)}
                  required
                  error={field.state.meta.errors.length > 0}
                  helperText={field.state.meta.errors[0] || ""}
                />
              )}
            </form.Field>
          </div>

          <form.Field name="language">
            {field => (
              <Select
                label={tApp("language")}
                options={languageOptions}
                value={field.state.value}
                onChange={e =>
                  field.handleChange(e.target.value as LanguageEnum)
                }
                fullWidth
              />
            )}
          </form.Field>

          <div className="border-[var(--border)] border-t pt-6">
            <h2 className="mb-4 font-semibold text-[var(--foreground)] text-xl">
              {tApp("changePassword")}
            </h2>

            <div className="space-y-4">
              <form.Field name="newPassword">
                {field => (
                  <Input
                    label={tApp("newPassword")}
                    type="password"
                    value={field.state.value}
                    onChange={e => field.handleChange(e.target.value)}
                  />
                )}
              </form.Field>

              <form.Field
                name="confirmPassword"
                validators={{
                  onChange: validatePasswordMatch,
                  onBlur: validatePasswordMatch,
                }}
              >
                {field => (
                  <Input
                    label={tApp("confirmNewPassword")}
                    type="password"
                    value={field.state.value}
                    onChange={e => field.handleChange(e.target.value)}
                    error={field.state.meta.errors.length > 0}
                    helperText={field.state.meta.errors[0]}
                  />
                )}
              </form.Field>

              <form.Subscribe
                selector={state =>
                  isCurrentPasswordNeeded(state.values, user?.email)
                }
              >
                {isNeeded => (
                  <form.Field
                    name="currentPassword"
                    validators={{
                      onChangeListenTo: ["newPassword", "email"],
                      onChange: validateCurrentPassword,
                    }}
                  >
                    {field =>
                      isNeeded && (
                        <Input
                          label={tApp("currentPassword")}
                          type="password"
                          autoComplete="current-password"
                          value={field.state.value}
                          onChange={e => field.handleChange(e.target.value)}
                          onBlur={field.handleBlur}
                          required
                          error={field.state.meta.errors.length > 0}
                          helperText={
                            field.state.meta.errors[0] ??
                            tApp("currentPasswordHint", {
                              forgotPassword: tAuth("forgotPassword"),
                            })
                          }
                        />
                      )
                    }
                  </form.Field>
                )}
              </form.Subscribe>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-6 sm:flex-row">
            <form.Subscribe
              selector={state => [state.canSubmit, state.isSubmitting]}
            >
              {([canSubmit, isSubmitting]) => (
                <Button
                  type="submit"
                  variant="outlined"
                  disabled={
                    !canSubmit || isSubmitting || isUpdateUserProfilePending
                  }
                  loading={isSubmitting || isUpdateUserProfilePending}
                  loadingPosition="end"
                  className="w-full sm:w-auto"
                  sx={{ padding: "10px 24px" }}
                >
                  {tApp("saveChanges")}
                </Button>
              )}
            </form.Subscribe>

            <Button
              variant="text"
              onClick={() => router.back()}
              className="w-full sm:w-auto"
              sx={{ padding: "10px 24px" }}
            >
              {tApp("cancel")}
            </Button>
          </div>
        </form>
      </div>

      {/* Appearance */}
      <div className="mt-6 rounded-[var(--radius-lg)] border border-hairline bg-surface-solid p-6 shadow-[var(--shadow-sm)] md:p-8">
        <h2 className="mb-4 font-technovier text-2xl text-foreground">
          {tApp("appearance")}
        </h2>
        <div className="grid max-w-md grid-cols-2 gap-4">
          {(["light", "dark"] as const).map(mode => {
            const active = mounted && theme === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-3 rounded-[var(--radius-md)] border-2 p-4 text-left transition-colors duration-[var(--hover-transition)]",
                  active
                    ? "border-primary bg-bg-icon"
                    : "border-hairline hover:border-primary/50",
                )}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-list-item-bcg text-foreground">
                  {mode === "light" ? <LightModeIcon /> : <DarkModeIcon />}
                </span>
                <span className="font-semibold text-foreground">
                  {mode === "light" ? tApp("themeLight") : tApp("themeDark")}
                </span>
                {active && <CheckIcon className="ml-auto text-primary" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
