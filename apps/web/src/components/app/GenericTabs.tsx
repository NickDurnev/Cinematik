"use client";

import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import { useTheme } from "@mui/material/styles";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import useMediaQuery from "@mui/material/useMediaQuery";
import * as React from "react";

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

interface TabConfig {
  label: string;
  content: React.ReactNode;
}

interface GenericTabsProps {
  tabs: TabConfig[];
  ariaLabel: string;
  centered?: boolean;
}

const getTabStyles = (theme: Theme) => ({
  fontSize: "1.5rem",
  fontWeight: "semibold",
  width: "25%",
  [theme.breakpoints.down("md")]: {
    width: "33.333%",
    minWidth: 0,
  },
  color: "var(--foreground)",
  "&:hover": {
    color: "var(--primary)",
  },
  "&.Mui-selected": {
    color: "var(--primary)",
  },
  "&.Mui-selected:hover": {
    color: "var(--primary)",
  },
  "&.Mui-selected:focus-within:focus-within:focus-within:hover": {
    color: "var(--primary)",
  },
});

function CustomTabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

function a11yProps(index: number) {
  return {
    id: `simple-tab-${index}`,
    "aria-controls": `simple-tabpanel-${index}`,
  };
}

export const GenericTabs = ({
  tabs,
  ariaLabel,
  centered = true,
}: GenericTabsProps) => {
  const theme = useTheme();
  const isTabletUp = useMediaQuery(theme.breakpoints.up("md"));
  const [value, setValue] = React.useState(0);
  const tabStyles = React.useMemo(() => getTabStyles(theme), [theme]);

  const handleChange = (_event: React.SyntheticEvent, newValue: number) => {
    setValue(newValue);
  };

  return (
    <Box sx={{ width: "100%" }}>
      <Box
        sx={{
          borderBottom: 1,
          borderColor: "var(--primary)",
          color: "var(--foreground)",
          indicatorColor: "var(--primary)",
        }}
      >
        <Tabs
          value={value}
          onChange={handleChange}
          aria-label={ariaLabel}
          centered={centered ? isTabletUp : false}
          sx={{
            "& .MuiTabs-indicator": {
              backgroundColor: "var(--primary)",
            },
          }}
        >
          {tabs.map((tab, index) => (
            <Tab
              key={index}
              label={tab.label}
              sx={tabStyles}
              {...a11yProps(index)}
            />
          ))}
        </Tabs>
      </Box>
      {tabs.map((tab, index) => (
        <CustomTabPanel key={index} value={value} index={index}>
          {tab.content}
        </CustomTabPanel>
      ))}
    </Box>
  );
};
