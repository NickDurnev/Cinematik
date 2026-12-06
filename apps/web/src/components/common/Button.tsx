import { ButtonProps, Button as MuiButton } from "@mui/material";
import IconButton from "@mui/material/IconButton";

import { cn } from "@/libs/tailwind-merge";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "destructive"
  | "filled";

const focusRing = {
  outline: "2px solid var(--primary)",
  outlineOffset: 2,
};

/** 44×44 touch target; padding sized so ~28px glyphs feel balanced (no hover scale). */
const iconButtonSx = {
  color: "var(--foreground)",
  boxSizing: "border-box",
  padding: 4,
  minWidth: 44,
  minHeight: 44,
  maxWidth: 44,
  maxHeight: 44,
  transition:
    "color var(--hover-transition) var(--hover-time-function), background-color var(--hover-transition) var(--hover-time-function)",
  "&:hover": {
    color: "var(--primary)",
    backgroundColor: "color-mix(in srgb, var(--primary) 12%, transparent)",
  },
  "&.Mui-focusVisible": {
    ...focusRing,
    color: "var(--primary)",
    backgroundColor: "color-mix(in srgb, var(--primary) 14%, transparent)",
  },
  "&.Mui-disabled": {
    color: "var(--muted-foreground)",
    opacity: 0.55,
    backgroundColor: "transparent",
  },
};

const defaultSx = {
  border: "1px solid var(--primary)",
  borderColor: "var(--primary)",
  color: "var(--foreground)",
  textTransform: "none",
  fontWeight: 500,
  transition:
    "background-color var(--hover-transition) var(--hover-time-function), color var(--hover-transition) var(--hover-time-function), border-color var(--hover-transition) var(--hover-time-function), box-shadow var(--hover-transition) var(--hover-time-function)",
  borderRadius: "var(--radius-md)",
  minHeight: 44,
  padding: "10px 20px",
  // Gentle tint fill on hover keeps the label readable in both themes
  // (solid-fill + inverted text washed out on the medium-value primary).
  "&:hover": {
    backgroundColor: "color-mix(in srgb, var(--primary) 15%, transparent)",
    color: "var(--foreground)",
    borderColor: "var(--primary)",
  },
  "&.Mui-focusVisible": {
    ...focusRing,
    boxShadow: "0 0 0 3px color-mix(in srgb, var(--primary) 35%, transparent)",
  },
  "&.Mui-disabled": {
    color: "var(--muted-foreground)",
    borderColor: "var(--muted)",
    opacity: 0.65,
    cursor: "not-allowed",
  },
};

const variantSx: Record<ButtonVariant, object> = {
  primary: {
    ...defaultSx,
  },
  secondary: {
    ...defaultSx,
    backgroundColor: "var(--secondary)",
    borderColor: "var(--primary)",
    "&:hover": {
      backgroundColor:
        "color-mix(in srgb, var(--primary) 18%, var(--secondary))",
      color: "var(--foreground)",
      borderColor: "var(--primary)",
    },
    "&.Mui-focusVisible": {
      ...focusRing,
      boxShadow:
        "0 0 0 3px color-mix(in srgb, var(--primary) 28%, transparent)",
    },
  },
  ghost: {
    ...defaultSx,
    border: "1px solid transparent",
    backgroundColor: "transparent",
    borderColor: "transparent",
    "&:hover": {
      color: "var(--primary)",
      backgroundColor: "color-mix(in srgb, var(--primary) 10%, transparent)",
      borderColor: "transparent",
    },
    "&.Mui-focusVisible": {
      ...focusRing,
      borderColor: "var(--primary)",
      boxShadow: "none",
    },
  },
  destructive: {
    ...defaultSx,
    backgroundColor: "transparent",
    borderColor: "var(--destructive)",
    color: "var(--destructive)",
    "&:hover": {
      backgroundColor: "var(--destructive)",
      color: "var(--background)",
      borderColor: "var(--destructive)",
      opacity: 1,
    },
    "&.Mui-focusVisible": {
      outline: "2px solid var(--destructive)",
      outlineOffset: 2,
      boxShadow:
        "0 0 0 3px color-mix(in srgb, var(--destructive) 35%, transparent)",
    },
  },
  // Solid primary CTA (Login, primary actions). Filled, not outlined.
  filled: {
    ...defaultSx,
    backgroundColor: "var(--primary)",
    borderColor: "var(--primary)",
    // Theme-adaptive label color so contrast holds on both the mid-tone
    // (light) and light (dark-theme) primary. --primary-hover shifts the fill
    // in the correct direction per theme to preserve that contrast on hover.
    color: "var(--on-primary)",
    boxShadow:
      "0 6px 18px -6px color-mix(in srgb, var(--primary) 70%, transparent)",
    "&:hover": {
      backgroundColor: "var(--primary-hover)",
      borderColor: "var(--primary-hover)",
      color: "var(--on-primary)",
    },
    "&.Mui-focusVisible": {
      ...focusRing,
      boxShadow:
        "0 0 0 3px color-mix(in srgb, var(--primary) 35%, transparent)",
    },
    "&.Mui-disabled": {
      backgroundColor: "var(--primary)",
      borderColor: "var(--primary)",
      color: "var(--on-primary)",
      opacity: 0.55,
    },
  },
};

type Props = ButtonProps & {
  className?: string;
  customVariant?: ButtonVariant;
  isIconButton?: boolean;
};

export const Button = ({
  children,
  className,
  sx,
  customVariant = "primary",
  isIconButton = false,
  ...props
}: Props) => {
  const selectedVariant = variantSx[customVariant];

  if (isIconButton) {
    return (
      <IconButton
        {...props}
        disableRipple
        size="small"
        className={cn(className, "rounded-full")}
        sx={[iconButtonSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
      >
        {children}
      </IconButton>
    );
  }

  const muiVariant = customVariant === "ghost" ? "text" : "outlined";

  return (
    <MuiButton
      {...props}
      disableRipple
      variant={muiVariant}
      className={cn(className, "interactive")}
      sx={[selectedVariant, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    >
      {children}
    </MuiButton>
  );
};
