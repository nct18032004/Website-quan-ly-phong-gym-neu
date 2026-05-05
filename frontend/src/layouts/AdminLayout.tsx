import {
  AppstoreOutlined,
  BarChartOutlined,
  BellOutlined,
  CalendarOutlined,
  CarryOutOutlined,
  DashboardOutlined,
  DollarOutlined,
  FileTextOutlined,
  GiftOutlined,
  LogoutOutlined,
  MenuOutlined,
  NotificationOutlined,
  ScheduleOutlined,
  SettingOutlined,
  ShopOutlined,
  TeamOutlined,
  ToolOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Drawer, Grid, Layout, Menu } from "antd";
import { useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { MenuProps } from "antd";
import { NeuFitHubIcon } from "@/components/branding/NeuFitHubLogo";

const { Header, Sider, Content } = Layout;

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const menuItems: MenuProps["items"] = useMemo(
    () => [
      { key: "/admin", icon: <DashboardOutlined />, label: "Tổng quan" },
      { key: "/admin/users", icon: <UserOutlined />, label: "Tài khoản" },
      { key: "/admin/members", icon: <TeamOutlined />, label: "Hội viên" },
      { key: "/admin/packages", icon: <GiftOutlined />, label: "Gói tập" },
      { key: "/admin/trainers", icon: <ShopOutlined />, label: "Huấn luyện viên" },
      { key: "/admin/discount-codes", icon: <BarChartOutlined />, label: "Mã giảm giá" },
      { key: "/admin/invoices", icon: <DollarOutlined />, label: "Hóa đơn" },
      { key: "/admin/subscriptions", icon: <ScheduleOutlined />, label: "Đăng ký gói" },
      { key: "/admin/check-ins", icon: <ToolOutlined />, label: "Check-in" },
      { key: "/admin/group-classes", icon: <AppstoreOutlined />, label: "Môn lớp nhóm" },
      { key: "/admin/class-schedules", icon: <CalendarOutlined />, label: "Lịch lớp nhóm" },
      { key: "/admin/pt-bookings", icon: <CarryOutOutlined />, label: "Đặt lịch PT" },
      { key: "/admin/notifications", icon: <BellOutlined />, label: "Thông báo" },
      { key: "/admin/articles", icon: <FileTextOutlined />, label: "Bài viết" },
      { key: "/admin/announcements", icon: <NotificationOutlined />, label: "Tin / sự kiện gói" },
      { type: "divider" },
      { key: "/admin/settings", icon: <SettingOutlined />, label: "Cài đặt" },
    ],
    []
  );

  const selectedKey = useMemo(() => {
    const p = location.pathname.replace(/\/$/, "") || "/admin";
    const keys = [
      "/admin/settings",
      "/admin/users",
      "/admin/members",
      "/admin/packages",
      "/admin/trainers",
      "/admin/discount-codes",
      "/admin/invoices",
      "/admin/subscriptions",
      "/admin/check-ins",
      "/admin/group-classes",
      "/admin/class-schedules",
      "/admin/pt-bookings",
      "/admin/notifications",
      "/admin/articles",
      "/admin/announcements",
      "/admin",
    ];
    for (const k of keys) {
      if (k === "/admin") {
        if (p === "/admin") return "/admin";
        continue;
      }
      if (p.startsWith(k)) return k;
    }
    return "/admin";
  }, [location.pathname]);

  const onMenuClick: MenuProps["onClick"] = ({ key }) => {
    navigate(key);
    setDrawerOpen(false);
  };

  const menu = (
    <Menu
      theme="dark"
      mode="inline"
      selectedKeys={[selectedKey]}
      items={menuItems}
      onClick={onMenuClick}
      className="admin-side-menu border-none bg-transparent pt-2 pb-4"
    />
  );

  return (
    <Layout className="min-h-screen">
      {!isMobile && (
        <Sider width={272} theme="dark" className="admin-sider-surface !border-r !border-white/5">
          <AdminBrand />
          {menu}
          <div className="mt-4 border-t border-white/10 px-4 py-4">
            <Button
              block
              type="default"
              ghost
              className="!mb-2 !text-white"
              onClick={() => navigate("/")}
            >
              Giao diện vận hành
            </Button>
          </div>
        </Sider>
      )}

      <Layout>
        <Header
          className="app-header-glass flex items-center justify-between gap-2 border-b border-slate-200/70 px-3 py-0 backdrop-blur-xl md:px-6"
          style={{ background: "rgba(255,255,255,0.9)" }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {isMobile && (
              <Button
                type="text"
                icon={<MenuOutlined className="text-lg" />}
                onClick={() => setDrawerOpen(true)}
                aria-label="Mở menu"
              />
            )}
            <span className="truncate text-sm font-semibold text-slate-800 md:text-base">
              NEU FitHub Admin
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button type="link" size="small" onClick={() => navigate("/")} className="hidden sm:inline">
              Vận hành
            </Button>
            <Button
              type="text"
              className="!flex !max-w-[160px] items-center gap-2 md:!max-w-[220px]"
              onClick={() => navigate("/admin/settings")}
            >
              <Avatar
                size={32}
                className="!shrink-0 !bg-gradient-to-br !from-violet-600 !to-indigo-600 !text-xs"
              >
                {user?.fullName?.charAt(0) ?? "A"}
              </Avatar>
              <span className="hidden min-w-0 text-left md:block">
                <span className="block truncate text-sm font-medium">{user?.fullName}</span>
                <span className="block truncate text-xs text-slate-500">Administrator</span>
              </span>
            </Button>
            <Button
              type="text"
              danger
              icon={<LogoutOutlined />}
              onClick={() => logout().then(() => navigate("/login"))}
            />
          </div>
        </Header>

        {isMobile && (
          <Drawer
            title={<AdminBrand compact />}
            placement="left"
            width={280}
            onClose={() => setDrawerOpen(false)}
            open={drawerOpen}
            styles={{ body: { padding: 0, background: "#0c1222" } }}
          >
            {menu}
            <div className="border-t border-white/10 px-4 py-4">
              <Button block ghost className="!text-white" onClick={() => { navigate("/"); setDrawerOpen(false); }}>
                Giao diện vận hành
              </Button>
            </div>
          </Drawer>
        )}

        <Content className="px-3 py-4 sm:px-5 sm:py-6 md:px-8">
          <div className="admin-content-shell mx-auto max-w-[1600px]">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}

function AdminBrand({ compact }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-center gap-3 border-b border-white/[0.06] ${compact ? "px-4 py-4" : "h-[58px] px-5"}`}
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/10 backdrop-blur-sm">
        <NeuFitHubIcon size={34} />
      </div>
      <div className="min-w-0">
        <div className={`truncate bg-gradient-to-r from-white to-emerald-100/90 bg-clip-text font-semibold text-transparent ${compact ? "text-sm" : "text-base"}`}>
          NEU FitHub Admin
        </div>
        {!compact && <div className="truncate text-xs text-slate-400">Hệ thống quản trị</div>}
      </div>
    </div>
  );
}
