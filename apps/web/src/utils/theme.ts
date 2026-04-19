import { createTheme } from "@mui/material/styles";

declare module "@mui/material/styles" {
  interface Theme {
    status: {
      danger: string;
    };
  }
  interface ThemeOptions {
    status?: {
      danger?: string;
    };
  }
  export interface PaletteOptions {
    navColor: { main: string };
    mainTextColor: { main: string };
    accentColor: { main: string };
  }
  export interface Palette {
    navColor: { main: string };
    mainTextColor: { main: string };
    accentColor: { main: string };
  }
}

/** Light-mode hex values match `:root` in `globals.css`. Overrides below still use CSS vars for theme sync at runtime. */
const theme = createTheme({
  cssVariables: true,
  status: {
    danger: "#d94848",
  },
  shape: {
    borderRadius: 10,
  },
  palette: {
    mode: "light",
    primary: {
      main: "#6b7fd7",
      contrastText: "#e6eaf5",
    },
    secondary: {
      main: "#cfd8f0",
      contrastText: "#12151c",
    },
    error: {
      main: "#d94848",
    },
    background: {
      default: "#e6eaf5",
      paper: "#eef1f8",
    },
    text: {
      primary: "#12151c",
      secondary: "#5c6378",
      disabled: "#5c6378",
    },
    divider: "rgba(18, 21, 28, 0.12)",
    navColor: {
      main: "transparent",
    },
    mainTextColor: {
      main: "#12151c",
    },
    accentColor: {
      main: "#6b7fd7",
    },
  },
  typography: {
    fontFamily: "var(--font-muller), system-ui, sans-serif",
    fontWeightLight: 300,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    fontWeightBold: 600,
    button: {
      fontWeight: 500,
      fontSize: "1rem",
      lineHeight: 1.25,
      textTransform: "none",
    },
    h1: {
      fontFamily: "var(--font-technovier), var(--font-muller), sans-serif",
      fontWeight: 400,
      letterSpacing: "0.02em",
    },
    h2: {
      fontFamily: "var(--font-technovier), var(--font-muller), sans-serif",
      fontWeight: 400,
    },
    h3: {
      fontWeight: 500,
    },
    body1: {
      fontSize: "1rem",
      lineHeight: 1.5,
    },
    body2: {
      fontSize: "0.875rem",
      lineHeight: 1.43,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: "var(--muted) transparent",
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableRipple: true,
      },
      styleOverrides: {
        root: {
          borderRadius: "var(--radius-md)",
          minHeight: 44,
          textTransform: "none",
          transition:
            "background-color var(--hover-transition) var(--hover-time-function), color var(--hover-transition) var(--hover-time-function), border-color var(--hover-transition) var(--hover-time-function), box-shadow var(--hover-transition) var(--hover-time-function)",
        },
      },
    },
    MuiIconButton: {
      defaultProps: {
        disableRipple: true,
      },
      styleOverrides: {
        root: {
          boxSizing: "border-box",
          transition:
            "color var(--hover-transition) var(--hover-time-function), background-color var(--hover-transition) var(--hover-time-function)",
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: "var(--radius-md)",
          transition:
            "border-color var(--hover-transition) var(--hover-time-function), box-shadow var(--hover-transition) var(--hover-time-function)",
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: "var(--primary)",
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: "var(--foreground)",
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: "var(--foreground)",
          },
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: "outlined",
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: "var(--foreground)",
          "&.Mui-focused": {
            color: "var(--foreground)",
          },
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          color: "var(--foreground)",
          transition:
            "background-color var(--hover-transition) var(--hover-time-function)",
          "&.Mui-focusVisible": {
            outline: "2px solid var(--primary)",
            outlineOffset: -2,
            backgroundColor:
              "color-mix(in srgb, var(--primary) 12%, transparent)",
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: "var(--modal-bg-color)",
          color: "var(--foreground)",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: "var(--radius-lg)",
          backgroundColor: "var(--modal-bg-color)",
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: "var(--muted)",
          color: "var(--foreground)",
          fontSize: "0.8125rem",
          borderRadius: "var(--radius-sm)",
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
    MuiList: {
      styleOverrides: {
        root: {
          backgroundColor: "var(--background)",
          color: "var(--foreground)",
        },
      },
    },
  },
});

export default theme;
