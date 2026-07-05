import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/libs/tailwind-merge";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  startIcon?: ReactNode;
  children: ReactNode;
};

/**
 * Pill for genres, filters and tags. Selectable via `active`. Uses theme
 * tokens only; 44px-friendly hit area via padding.
 */
export const Chip = ({
  active = false,
  startIcon,
  children,
  className,
  ...props
}: Props) => {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold text-sm",
        "transition-[background-color,color,border-color] duration-[var(--hover-transition)] ease-[var(--hover-time-function)]",
        active
          ? "border-transparent bg-primary text-white"
          : "border-hairline bg-bg-icon text-link hover:border-transparent hover:bg-primary hover:text-white",
        className,
      )}
      {...props}
    >
      {startIcon}
      {children}
    </button>
  );
};
