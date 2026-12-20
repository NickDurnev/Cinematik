"use client";

import Close from "@mui/icons-material/Close";
import { Box, IconButton, Typography } from "@mui/material";
import type { ToastContentProps } from "react-toastify";

export interface MatchToastData {
  heading: string;
  body: string;
  closeLabel: string;
  poster_path: string | null;
}

const POSTER_BASE = "https://image.tmdb.org/t/p/w92";

export function MatchToastContent({
  closeToast,
  data,
}: ToastContentProps<MatchToastData>) {
  if (!data) {
    return null;
  }
  const payload = data;
  const posterUrl = payload.poster_path
    ? `${POSTER_BASE}${payload.poster_path}`
    : null;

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
      {posterUrl && (
        <Box
          component="img"
          src={posterUrl}
          alt=""
          sx={{
            width: 48,
            height: 72,
            objectFit: "cover",
            borderRadius: 1,
            flexShrink: 0,
          }}
        />
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 600, color: "text.primary" }}
        >
          {payload.heading}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {payload.body}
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
        aria-label={payload.closeLabel}
      >
        <Close fontSize="small" />
      </IconButton>
    </Box>
  );
}
