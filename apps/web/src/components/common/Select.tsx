import { Box, FormControl, InputLabel, MenuItem } from "@mui/material";
import type { FormControlProps } from "@mui/material/FormControl";
import MuiSelect, {
  type SelectProps as MuiSelectProps,
} from "@mui/material/Select";
import * as React from "react";

import { Option } from "@/types/general";

const DEFAULT_SELECT_STYLES = {
  "&.MuiOutlinedInput-root": {
    borderRadius: "var(--radius-md)",
    transition:
      "box-shadow var(--hover-transition) var(--hover-time-function), border-color var(--hover-transition) var(--hover-time-function)",
  },
  "& .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--primary)",
  },
  "&:hover .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--foreground)",
  },
  "&.Mui-focused": {
    boxShadow: "0 0 0 3px color-mix(in srgb, var(--primary) 28%, transparent)",
  },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--foreground)",
  },
  "& .MuiSelect-select": {
    color: "var(--foreground)",
    padding: "8.5px",
  },
  "& .MuiSelect-icon": {
    color: "var(--foreground)",
  },
  "& .MuiSelect-iconOpen": {
    color: "var(--foreground)",
  },
};

export type SelectProps = Omit<
  MuiSelectProps<string | number>,
  "children" | "label" | "value"
> & {
  value?: string;
  label?: string;
  options?: Option[];
  formControlProps?: FormControlProps;
  fullWidth?: boolean;
  children?: React.ReactNode;
};

export const Select = ({
  sx,
  children,
  options,
  label,
  id,
  labelId,
  fullWidth = true,
  formControlProps,
  ...props
}: SelectProps) => {
  const generatedId = React.useId();
  const inputLabelId = label ? `${generatedId}-label` : undefined;
  // `labelId` names a label outside the component; without it the floating
  // label labels the select.
  const resolvedLabelId = labelId ?? inputLabelId;
  const resolvedId = id ?? `${generatedId}-select`;

  return (
    <div className="interactive relative">
      <Box sx={{ minWidth: 120 }}>
        <FormControl fullWidth={fullWidth} {...formControlProps}>
          {label ? (
            <InputLabel
              sx={{
                color: "var(--foreground)",
                "&.Mui-focused": { color: "var(--foreground)" },
              }}
              id={inputLabelId}
            >
              {label}
            </InputLabel>
          ) : null}
          <MuiSelect
            id={resolvedId}
            labelId={resolvedLabelId}
            label={label}
            value={props.value}
            {...props}
            sx={[
              DEFAULT_SELECT_STYLES,
              ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
            ]}
          >
            {options?.map(opt => (
              <MenuItem
                key={String(opt.value)}
                value={opt.value}
                disabled={opt.disabled}
              >
                {opt.label}
              </MenuItem>
            ))}
            {children}
          </MuiSelect>
        </FormControl>
      </Box>
    </div>
  );
};
