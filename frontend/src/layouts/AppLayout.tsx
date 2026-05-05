import {
  BarChartOutlined,
  BellOutlined,
  CalendarOutlined,
  CarryOutOutlined,
  LoginOutlined,
  ControlOutlined,
  DashboardOutlined,
  DollarOutlined,
  GiftOutlined,
  LogoutOutlined,
  MenuOutlined,
  FileTextOutlined,
  ScheduleOutlined,
  SettingOutlined,
  TeamOutlined,
  ToolOutlined,
  TransactionOutlined,
  UserOutlined,
  UsergroupAddOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Drawer, Dropdown, Grid, Layout, Menu } from "antd";
import { useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { MenuProps } from "antd";
import { NeuFitHubIcon } from "@/components/branding/NeuFitHubLogo";
import { ChatDrawer } from "@/components/chat/ChatDrawer";

const { Header, Sider, Content } = Layout;

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, isAdmin, canAccessStaff } = useAuth();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const memberMenu: MenuProps["items"] =
    user?.role === "MEMBER"
      ? [
          { key: "/account", icon: <UserOutlined />, label: "Tài khoản" },
          { key: "/my-subscriptions", icon: <GiftOutlined />, label: "Gói đăng ký của tôi" },
          { key: "/my-schedule", icon: <ScheduleOutlined />, label: "Lịch tập" },
          { key: "/gym-check-in", icon: <LoginOutlined />, label: "Check-in phòng gym" },
          { key: "/my-payments", icon: <TransactionOutlined />, label: "Lịch sử thanh toán" },
          { key: "/articles", icon: <FileTextOutlined />, label: "Bài viết" },
        ]
      : [];

  const trainerMenu: MenuProps["items"] =
    user?.role === "TRAINER"
      ? [
          { key: "/trainer/schedule", icon: <ScheduleOutlined />, label: "Lịch làm việc" },
          { key: "/trainer/approvals", icon: <UsergroupAddOutlined />, label: "Duyệt học viên" },
          { key: "/trainer/students", icon: <TeamOutlined />, label: "Học viên đã duyệt" },
          { key: "/trainer/packages", icon: <GiftOutlined />, label: "Gói được phân công" },
          { key: "/trainer/group-classes", icon: <CalendarOutlined />, label: "Lớp nhóm & check-in" },
          { key: "/trainer/payroll", icon: <DollarOutlined />, label: "Lương & hoa hồng" },
        ]
      : [];

  const staffMenu: MenuProps["items"] = canAccessStaff
    ? [
        { key: "/", icon: <DashboardOutlined />, label: "Tổng quan" },
        { key: "/members", icon: <TeamOutlined />, label: "Hội viên" },
        { key: "/check-ins", icon: <ToolOutlined />, label: "Check-in" },
        { key: "/invoices", icon: <DollarOutlined />, label: "Hóa đơn" },
        { key: "/subscriptions", icon: <ScheduleOutlined />, label: "Gói đăng ký" },
      ]
    : [{ key: "/", icon: <DashboardOutlined />, label: "Tổng quan" }];

  const commonMenu: MenuProps["items"] = [
    { key: "/packages", icon: <GiftOutlined />, label: "Gói tập" },
    { key: "/trainers", icon: <UserOutlined />, label: "Huấn luyện viên" },
    ...(user?.role === "MEMBER"
      ? []
      : [{ key: "/class-schedules", icon: <CalendarOutlined />, label: "Lịch lớp nhóm" }]),
    { key: "/pt-bookings", icon: <CarryOutOutlined />, label: "Đặt lịch PT" },
    { key: "/notifications", icon: <BellOutlined />, label: "Thông báo" },
  ];

  const adminMenu: MenuProps["items"] = isAdmin
    ? [
        { type: "divider" },
        { key: "/admin/users", icon: <UserOutlined />, label: "Tài khoản hệ thống" },
        { key: "/discount-codes", icon: <BarChartOutlined />, label: "Mã giảm giá" },
      ]
    : [];

  const menuItems = [
    ...(staffMenu ?? []),
    ...(memberMenu ?? []),
    ...(trainerMenu ?? []),
    ...commonMenu,
    ...(adminMenu ?? []),
  ].filter(Boolean) as MenuProps["items"];

  const selectedKey = useMemo(() => {
    const p = location.pathname;
    const order = [
      "/settings",
      "/account",
      "/my-subscriptions",
      "/my-schedule",
      "/gym-check-in",
      "/my-payments",
      "/articles",
      "/trainer/schedule",
      "/trainer/approvals",
      "/trainer/students",
      "/trainer/packages",
      "/trainer/payroll",
      "/trainer/group-classes",
      "/members",
      "/check-ins",
      "/invoices",
      "/subscriptions",
      "/packages",
      "/trainers",
      "/class-schedules",
      "/pt-bookings",
      "/notifications",
      "/admin/users",
      "/users",
      "/discount-codes",
    ];
    for (const k of order) {
      if (p === k || p.startsWith(`${k}/`)) return k;
    }
    return "/";
  }, [location.pathname]);

  const onMenuClick: MenuProps["onClick"] = ({ key }) => {
    navigate(String(key));
    setDrawerOpen(false);
  };

  const sideMenu = (
    <Menu
      theme="light"
      mode="inline"
      selectedKeys={[selectedKey]}
      items={menuItems}
      onClick={onMenuClick}
      className="app-side-menu border-none bg-transparent pt-2 pb-8"
    />
  );

  return (
    <Layout className="min-h-screen">
      {!isMobile && (
        <Sider width={260} theme="light" className="app-sider-surface !border-r !border-slate-200/80">
          <div className="app-sider-brand flex h-[58px] items-center gap-3 px-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-white shadow-sm ring-1 ring-emerald-100/80">
              <NeuFitHubIcon size={34} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-semibold tracking-tight text-slate-900">
                NEU FitHub
              </div>
              <div className="truncate text-xs text-slate-500">Gym management & bookings</div>
            </div>
          </div>
          {sideMenu}
        </Sider>
      )}
      <Layout>
        <Header
          className="app-header-glass sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200/70 px-3 backdrop-blur-xl md:px-8"
          style={{ background: "rgba(255,255,255,0.82)" }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {isMobile && (
              <Button
                type="text"
                icon={<MenuOutlined className="text-lg" />}
                onClick={() => setDrawerOpen(true)}
                aria-label="Mở menu"
              />
            )}
            {isAdmin && (
              <Button
                type="primary"
                ghost
                size="small"
                className="!hidden sm:!inline-flex shrink-0"
                icon={<ControlOutlined />}
                onClick={() => navigate("/admin")}
              >
                Bảng quản trị
              </Button>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Button
              type="primary"
              ghost
              size="small"
              className="!inline-flex sm:!hidden"
              icon={<ControlOutlined />}
              onClick={() => navigate("/admin")}
            />
          )}
          <Button type="text" icon={<SettingOutlined />} onClick={() => navigate("/settings")}>
            <span className="hidden sm:inline">Cài đặt</span>
          </Button>
          <Dropdown
            menu={{
              items: [
                ...(user?.role === "MEMBER"
                  ? [
                      {
                        key: "account",
                        icon: <UserOutlined />,
                        label: "Tài khoản hội viên",
                        onClick: () => navigate("/account"),
                      },
                    ]
                  : []),
                ...(user?.role === "TRAINER"
                  ? [
                      {
                        key: "trainer-schedule",
                        icon: <ScheduleOutlined />,
                        label: "Lịch làm việc",
                        onClick: () => navigate("/trainer/schedule"),
                      },
                      {
                        key: "trainer-approvals",
                        icon: <UsergroupAddOutlined />,
                        label: "Duyệt học viên",
                        onClick: () => navigate("/trainer/approvals"),
                      },
                      {
                        key: "trainer-students",
                        icon: <TeamOutlined />,
                        label: "Học viên đã duyệt",
                        onClick: () => navigate("/trainer/students"),
                      },
                      {
                        key: "trainer-pt",
                        icon: <CarryOutOutlined />,
                        label: "Lịch PT",
                        onClick: () => navigate("/pt-bookings"),
                      },
                    ]
                  : []),
                {
                  key: "settings",
                  icon: <SettingOutlined />,
                  label: "Đổi mật khẩu",
                  onClick: () => navigate("/settings"),
                },
                { type: "divider" },
                {
                  key: "logout",
                  icon: <LogoutOutlined />,
                  label: "Đăng xuất",
                  danger: true,
                  onClick: () => logout().then(() => navigate("/login")),
                },
              ],
            }}
            placement="bottomRight"
          >
            <Button
              type="text"
              className="!h-auto !max-w-[240px] !rounded-xl !px-2 !py-1.5 hover:!bg-slate-100"
            >
              <Avatar
                size={36}
                src={
                  user?.avatarUrl &&
                  (user.avatarUrl.startsWith("data:image") || user.avatarUrl.startsWith("http"))
                    ? user.avatarUrl
                    : undefined
                }
                className="!bg-gradient-to-br !from-brand-500 !to-emerald-600 !text-sm"
              >
                {user?.fullName?.charAt(0) ?? "U"}
              </Avatar>
              <span className="ml-2 hidden text-left sm:inline-block">
                <div className="truncate text-sm font-medium text-slate-900">{user?.fullName}</div>
                <div className="text-xs text-slate-500">{user?.role}</div>
              </span>
            </Button>
          </Dropdown>
          </div>
        </Header>

        {isMobile && (
          <Drawer
            title={
              <div className="flex items-center gap-2">
                <NeuFitHubIcon size={36} />
                <span className="font-semibold">NEU FitHub</span>
              </div>
            }
            placement="left"
            width={280}
            onClose={() => setDrawerOpen(false)}
            open={drawerOpen}
            styles={{ body: { padding: 0, background: "#fff" } }}
          >
            {sideMenu}
          </Drawer>
        )}

        <Content className="m-3 md:m-6">
          <div className="app-content-shell">
            <Outlet />
          </div>
        </Content>
      </Layout>
      <ChatDrawer />
    </Layout>
  );
}
