import {
  ArrowUpOutlined,
  CalendarOutlined,
  CarryOutOutlined,
  DollarOutlined,
  LoginOutlined,
  TeamOutlined,
  UsergroupAddOutlined,
} from "@ant-design/icons";
import { Button, Card, Col, List, Row, Statistic, Typography } from "antd";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, apiGet } from "@/api/client";
import type { MemberReportOverview as MemberOverview } from "@/api/types";
import { useAuth } from "@/contexts/AuthContext";
import { RichHtmlContent } from "@/components/common/RichHtmlContent";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import dayjs from "dayjs";

interface DashboardData {
  totalMembers: number;
  activeSubscriptions: number;
  revenueToday: unknown;
  checkInsToday: number;
}

interface AnnItem {
  id: string;
  title: string;
  summary: string | null;
  eventDate: string | null;
  trainerDisplayName: string | null;
  ctaLabel: string | null;
  package?: { id: string; name: string; slug: string } | null;
}

interface TrainerOverview {
  pendingMemberApprovals: number;
  upcomingPtBookings: number;
  pendingPtCheckIns: number;
  pendingClassCheckIns: number;
  classSessionsToday: number;
  approvedStudentsCount: number;
  assignedPackagesCount: number;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, canAccessStaff } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(canAccessStaff);
  const [err, setErr] = useState<string | null>(null);
  const [ann, setAnn] = useState<AnnItem[]>([]);
  const [memberOv, setMemberOv] = useState<MemberOverview | null>(null);
  const [memberOvLoading, setMemberOvLoading] = useState(false);
  const [trainerOv, setTrainerOv] = useState<TrainerOverview | null>(null);
  const [trainerOvLoading, setTrainerOvLoading] = useState(false);

  useEffect(() => {
    if (!canAccessStaff) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const d = await apiGet<DashboardData>("/reports/dashboard");
        if (!cancelled) setData(d);
      } catch (e) {
        if (!cancelled) setErr(getErrorMessage(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canAccessStaff]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await api.get<{ data: AnnItem[] }>("/public/package-announcements", {
          params: { page: 1, limit: 10 },
        });
        if (!cancelled) setAnn(r.data.data ?? []);
      } catch {
        if (!cancelled) setAnn([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (user?.role !== "MEMBER") return;
    let cancelled = false;
    setMemberOvLoading(true);
    (async () => {
      try {
        const d = await apiGet<MemberOverview>("/reports/member-overview");
        if (!cancelled) setMemberOv(d);
      } catch {
        if (!cancelled) setMemberOv(null);
      } finally {
        if (!cancelled) setMemberOvLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  useEffect(() => {
    if (user?.role !== "TRAINER") return;
    let cancelled = false;
    setTrainerOvLoading(true);
    (async () => {
      try {
        const d = await apiGet<TrainerOverview>("/reports/trainer-overview");
        if (!cancelled) setTrainerOv(d);
      } catch {
        if (!cancelled) setTrainerOv(null);
      } finally {
        if (!cancelled) setTrainerOvLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  return (
    <div>
      <PageHeader
        title="Tổng quan"
        description={
          user?.role === "TRAINER"
            ? `Xin chào ${user?.fullName} — trung tâm công việc HLV (duyệt học viên, lịch PT, lớp nhóm).`
            : `Xin chào ${user?.fullName} — bảng điều khiển vận hành phòng tập.`
        }
      />

      {err && (
        <Typography.Text type="danger" className="mb-4 block">
          {err}
        </Typography.Text>
      )}

      {canAccessStaff && (
        <Row gutter={[20, 20]}>
          <Col xs={24} sm={12} xl={6}>
            <div className="stat-surface">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-lg bg-emerald-50 p-2 text-brand-600">
                  <TeamOutlined className="text-lg" />
                </span>
                <ArrowUpOutlined className="text-slate-300" />
              </div>
              <Statistic
                title={<span className="text-slate-500">Hội viên</span>}
                value={data?.totalMembers ?? "—"}
                loading={loading}
                valueStyle={{ fontWeight: 600 }}
              />
            </div>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <div className="stat-surface">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-lg bg-sky-50 p-2 text-sky-600">
                  <CalendarOutlined className="text-lg" />
                </span>
              </div>
              <Statistic
                title={<span className="text-slate-500">Gói đang hoạt động</span>}
                value={data?.activeSubscriptions ?? "—"}
                loading={loading}
                valueStyle={{ fontWeight: 600 }}
              />
            </div>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <div className="stat-surface">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
                  <DollarOutlined className="text-lg" />
                </span>
              </div>
              <Statistic
                title={<span className="text-slate-500">Doanh thu hôm nay</span>}
                value={
                  data?.revenueToday != null
                    ? Number(data.revenueToday).toLocaleString("vi-VN")
                    : "—"
                }
                suffix="₫"
                loading={loading}
                valueStyle={{ fontWeight: 600 }}
              />
            </div>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <div className="stat-surface">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-lg bg-violet-50 p-2 text-violet-600">
                  <TeamOutlined className="text-lg" />
                </span>
              </div>
              <Statistic
                title={<span className="text-slate-500">Check-in hôm nay</span>}
                value={data?.checkInsToday ?? "—"}
                loading={loading}
                valueStyle={{ fontWeight: 600 }}
              />
            </div>
          </Col>
        </Row>
      )}

      {!canAccessStaff && user?.role === "MEMBER" && (
        <Row gutter={[16, 16]} className="mb-6">
          <Col xs={24} sm={8}>
            <div className="stat-surface">
              <Statistic
                title={<span className="text-slate-500">Gói đang tập</span>}
                value={
                  memberOvLoading
                    ? "—"
                    : (() => {
                        const act = memberOv?.activeSubscriptions.filter((s) => s.status === "ACTIVE") ?? [];
                        if (act.length === 0) return "Chưa có gói active";
                        const names = act.map((s) => s.package.name);
                        return names.length <= 2 ? names.join(" · ") : `${names[0]} (+${names.length - 1} gói)`;
                      })()
                }
                loading={memberOvLoading}
                valueStyle={{ fontSize: 18, fontWeight: 600 }}
              />
              {memberOv?.activeSubscriptions?.some((s) => s.status === "ACTIVE") ? (
                <Typography.Text type="secondary" className="mt-2 block text-xs">
                  Hết hạn sớm nhất:{" "}
                  {dayjs(
                    Math.min(
                      ...memberOv.activeSubscriptions
                        .filter((s) => s.status === "ACTIVE")
                        .map((s) => new Date(s.endDate).getTime())
                    )
                  ).format("DD/MM/YYYY")}
                </Typography.Text>
              ) : null}
            </div>
          </Col>
          <Col xs={24} sm={8}>
            <div className="stat-surface">
              <Statistic
                title={<span className="text-slate-500">Buổi PT sắp tới</span>}
                value={memberOvLoading ? "—" : (memberOv?.upcomingPtBookings ?? "—")}
                loading={memberOvLoading}
                valueStyle={{ fontWeight: 600 }}
              />
            </div>
          </Col>
          <Col xs={24} sm={8}>
            <div className="stat-surface">
              <Statistic
                title={<span className="text-slate-500">Chờ HLV duyệt</span>}
                value={memberOvLoading ? "—" : (memberOv?.pendingTrainerApprovals ?? "—")}
                loading={memberOvLoading}
                valueStyle={{ fontWeight: 600 }}
              />
            </div>
          </Col>
        </Row>
      )}

      {!canAccessStaff && user?.role === "MEMBER" && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link to="/my-schedule">
            <Button type="primary">Xem lịch tập</Button>
          </Link>
          <Link to="/my-subscriptions">
            <Button type="default">Chi tiết gói đăng ký</Button>
          </Link>
        </div>
      )}

      {!canAccessStaff && user?.role === "TRAINER" && (
        <>
          <Row gutter={[16, 16]} className="mb-4">
            <Col xs={24} sm={12} md={8}>
              <div className="stat-surface">
                <Statistic
                  title={<span className="text-slate-500">Chờ duyệt ghép HLV</span>}
                  value={trainerOvLoading ? "—" : (trainerOv?.pendingMemberApprovals ?? "—")}
                  loading={trainerOvLoading}
                  prefix={<UsergroupAddOutlined className="text-amber-500" />}
                  valueStyle={{ fontWeight: 600 }}
                />
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="stat-surface">
                <Statistic
                  title={<span className="text-slate-500">Buổi PT sắp tới</span>}
                  value={trainerOvLoading ? "—" : (trainerOv?.upcomingPtBookings ?? "—")}
                  loading={trainerOvLoading}
                  prefix={<CarryOutOutlined className="text-emerald-500" />}
                  valueStyle={{ fontWeight: 600 }}
                />
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="stat-surface">
                <Statistic
                  title={<span className="text-slate-500">Học viên đã duyệt</span>}
                  value={trainerOvLoading ? "—" : (trainerOv?.approvedStudentsCount ?? "—")}
                  loading={trainerOvLoading}
                  prefix={<TeamOutlined className="text-sky-500" />}
                  valueStyle={{ fontWeight: 600 }}
                />
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="stat-surface">
                <Statistic
                  title={<span className="text-slate-500">Check-in PT chờ xử lý</span>}
                  value={trainerOvLoading ? "—" : (trainerOv?.pendingPtCheckIns ?? "—")}
                  loading={trainerOvLoading}
                  valueStyle={{ fontWeight: 600 }}
                />
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="stat-surface">
                <Statistic
                  title={<span className="text-slate-500">Check-in lớp chờ xử lý</span>}
                  value={trainerOvLoading ? "—" : (trainerOv?.pendingClassCheckIns ?? "—")}
                  loading={trainerOvLoading}
                  prefix={<LoginOutlined className="text-violet-500" />}
                  valueStyle={{ fontWeight: 600 }}
                />
              </div>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <div className="stat-surface">
                <Statistic
                  title={<span className="text-slate-500">Buổi lớp hôm nay</span>}
                  value={trainerOvLoading ? "—" : (trainerOv?.classSessionsToday ?? "—")}
                  loading={trainerOvLoading}
                  prefix={<CalendarOutlined className="text-rose-500" />}
                  valueStyle={{ fontWeight: 600 }}
                />
              </div>
            </Col>
          </Row>
          <div className="mb-8 flex flex-wrap gap-2">
            <Link to="/trainer/schedule">
              <Button type="primary">Lịch làm việc (tháng)</Button>
            </Link>
            <Link to="/trainer/approvals">
              <Button>Duyệt học viên</Button>
            </Link>
            <Link to="/pt-bookings">
              <Button>Lịch PT & check-in PT</Button>
            </Link>
            <Link to="/trainer/group-classes">
              <Button>Lớp nhóm & check-in lớp</Button>
            </Link>
            <Link to="/notifications">
              <Button>Gửi thông báo học viên</Button>
            </Link>
            <Link to="/trainer/students">
              <Button type="link">Danh sách học viên</Button>
            </Link>
          </div>
        </>
      )}

      {!canAccessStaff && user?.role !== "MEMBER" && user?.role !== "TRAINER" && (
        <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-8 text-center">
          <Typography.Title level={4} className="!mb-2">
            Chào mừng bạn đến với NEU FitHub
          </Typography.Title>
          <Typography.Text type="secondary">
            Vai trò <strong>{user?.role}</strong> — khám phá gói tập, lịch PT/lớp nhóm và thông báo từ menu bên
            trái.
          </Typography.Text>
        </div>
      )}

      <Card className="mt-8 border-slate-100 shadow-sm" title="Lịch khai giảng & sự kiện gói tập">
        {ann.length === 0 ? (
          <Typography.Text type="secondary">Chưa có tin xuất bản.</Typography.Text>
        ) : (
          <List
            dataSource={ann}
            renderItem={(a) => (
              <List.Item
                actions={[
                  a.package ? (
                    <Button key="go" type="link" onClick={() => navigate("/packages")}>
                      {a.ctaLabel || "Xem gói"}
                    </Button>
                  ) : null,
                ].filter(Boolean)}
              >
                <List.Item.Meta
                  title={a.title}
                  description={
                    <div className="space-y-1 text-sm text-slate-600">
                      {a.eventDate ? (
                        <div>{dayjs(a.eventDate).format("DD/MM/YYYY HH:mm")}</div>
                      ) : null}
                      {a.trainerDisplayName ? <div>HLV: {a.trainerDisplayName}</div> : null}
                      {a.summary?.trim() ? (
                        <RichHtmlContent html={a.summary.trim()} className="!text-sm" />
                      ) : null}
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  );
}
