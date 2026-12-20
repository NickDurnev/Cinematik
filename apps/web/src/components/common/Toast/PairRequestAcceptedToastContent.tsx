"use client";

import Close from "@mui/icons-material/Close";
import { Box, IconButton, Typography } from "@mui/material";
import type { ToastContentProps } from "react-toastify";

export interface PairRequestAcceptedToastData {
  heading: string;
  body: string;
  closeLabel: string;
}

export function PairRequestAcceptedToastContent({
  closeToast,
  data,
}: ToastContentProps<PairRequestAcceptedToastData>) {
  if (!data) {
    return null;
  }

  return (
    <Box
      sx={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        pr: 4,
        py: 0.5,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 600, color: "text.primary" }}
        >
          {data.heading}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {data.body}
        </Typography>
      </Box>
      <IconButton
        size="small"
        onClick={e => {
          e.stopPropagation();
          closeToast();
        }}
        sx={{
          position: "absolute",
          top: 4,
          right: 4,
          color: "text.secondary",
        }}
        aria-label={data.closeLabel}
      >
        <Close fontSize="small" />
      </IconButton>
    </Box>
  );
}
