import { TextField, TextFieldProps } from "@mui/material";

export type InputProps = TextFieldProps & {
  /** Tighter vertical spacing (e.g. app header search). */
  compact?: boolean;
};

const DEFAULT_INPUT_STYLES = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "var(--radius-md)",
    transition:
      "border-color var(--hover-transition) var(--hover-time-function), box-shadow var(--hover-transition) var(--hover-time-function)",
    "& fieldset": {
      borderColor: "var(--primary)",
    },
    "&:hover fieldset": {
      borderColor: "var(--foreground)",
    },
    "&.Mui-focused": {
      boxShadow:
        "0 0 0 3px color-mix(in srgb, var(--primary) 28%, transparent)",
    },
    "&.Mui-focused fieldset": {
      borderColor: "var(--foreground)",
      borderWidth: "1px",
    },
  },
};

export const Input = ({ sx, compact, margin, ...props }: InputProps) => {
  const resolvedMargin = margin ?? (compact ? "dense" : "normal");

  return (
    <div className="interactive relative">
      <TextField
        {...props}
        fullWidth
        margin={resolvedMargin}
        slotProps={{
          inputLabel: { style: { color: "var(--foreground)" } },
          htmlInput: {
            style: {
              color: "var(--foreground)",
              background: "transparent",
              borderRadius: "var(--radius-md)",
              fontSize: 16,
            },
          },
        }}
        sx={[
          DEFAULT_INPUT_STYLES,
          ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
        ]}
      />
    </div>
  );
};
