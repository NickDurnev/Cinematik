"use client";

import Close from "@mui/icons-material/Close";
import { Box, IconButton, Typography } from "@mui/material";
import type { ToastContentProps } from "react-toastify";

export interface AppNotificationToastData {
  title: string;
  message?: string;
  onGoToPairs?: () => void;
  closeLabel: string;
  goToPairsLabel?: string;
}

export function AppNotificationToast({
  closeToast,
  data,
}: ToastContentProps<AppNotificationToastData>) {
  const payload = data;
  if (!payload) {
    return null;
  }

  const handleGoToPairs = () => {
    payload.onGoToPairs?.();
    closeToast();
  };

  const text = (
    <>
      <Typography
        variant="subtitle1"
        sx={{ fontWeight: 600, color: "text.primary" }}
      >
        {payload.title}
      </Typography>
      {payload.message && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {payload.message}
        </Typography>
      )}
    </>
  );

  return (
    <Box
      sx={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        pr: 4,
        py: 0.5,
        width: "100%",
      }}
    >
      {payload.onGoToPairs ? (
        <Box
          component="button"
          type="button"
          onClick={handleGoToPairs}
          aria-label={payload.goToPairsLabel}
          sx={{
            flex: 1,
            minWidth: 0,
            border: "none",
            background: "transparent",
            textAlign: "left",
            cursor: "pointer",
            font: "inherit",
            p: 0,
          }}
        >
          {text}
        </Box>
      ) : (
        <Box sx={{ flex: 1, minWidth: 0 }}>{text}</Box>
      )}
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
        aria-label={payload.closeLabel}
      >
        <Close fontSize="small" />
      </IconButton>
    </Box>
  );
}
