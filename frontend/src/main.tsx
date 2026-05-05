import { App as AntApp, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: "#16a34a",
          colorSuccess: "#059669",
          colorInfo: "#0ea5e9",
          colorWarning: "#d97706",
          colorError: "#dc2626",
          colorLink: "#15803d",
          colorTextBase: "#0f172a",
          colorTextSecondary: "#64748b",
          colorBorder: "#e2e8f0",
          colorBgContainer: "#ffffff",
          colorBgLayout: "transparent",
          borderRadiusLG: 14,
          borderRadius: 10,
          fontFamily:
            '"Inter", "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          fontSize: 14,
          controlHeight: 38,
          lineHeight: 1.55,
          motionDurationMid: "0.2s",
        },
        components: {
          Layout: {
            headerBg: "rgba(255,255,255,0.88)",
            headerHeight: 58,
            siderBg: "#0c1222",
            triggerBg: "#0c1222",
            bodyBg: "transparent",
          },
          Menu: {
            darkItemBg: "transparent",
            darkSubMenuItemBg: "transparent",
            darkItemSelectedBg: "rgba(22,163,74,0.22)",
            darkItemHoverBg: "rgba(255,255,255,0.08)",
            itemBorderRadius: 10,
            itemMarginInline: 10,
            itemHeight: 40,
          },
          Card: {
            paddingLG: 22,
            borderRadiusLG: 16,
            boxShadowTertiary: "0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -8px rgba(15,23,42,0.08)",
          },
          Table: {
            headerBg: "#f1f5f9",
            headerSplitColor: "transparent",
            borderColor: "#e2e8f0",
            rowHoverBg: "rgba(22,163,74,0.04)",
            borderRadiusLG: 12,
          },
          Button: {
            primaryShadow: "0 2px 0 rgba(22, 163, 74, 0.06)",
            controlHeightLG: 44,
            borderRadiusLG: 12,
          },
          Input: {
            activeBorderColor: "#22c55e",
            hoverBorderColor: "#86efac",
            borderRadiusLG: 10,
          },
          Tabs: {
            inkBarColor: "#16a34a",
            itemSelectedColor: "#15803d",
            titleFontSize: 14,
          },
          Modal: { borderRadiusLG: 16 },
          Tag: { borderRadiusSM: 6 },
        },
      }}
    >
      <AntApp>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  </StrictMode>
);
