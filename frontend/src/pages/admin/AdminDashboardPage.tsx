import {
  CalendarOutlined,
  DollarOutlined,
  ShoppingOutlined,
  TeamOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { Card, Col, DatePicker, Row, Segmented, Spin, Statistic, Typography } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiGet } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";

type Preset = "day" | "month" | "year" | "custom";

interface DashboardAnalytics {
  range: { from: string; to: string; timezone: string };
  summary: {
    totalMembers: number;
    activeSubscriptions: number;
    revenueInRange: number;
    checkInsInRange: number;
    newMembersInRange: number;
    paymentsCount: number;
    ptBookingsInRange: number;
    classEnrollmentsInRange: number;
  };
  seriesByDay: Array<{
    date: string;
    revenue: number;
    checkIns: number;
    newMembers: number;
    paymentsCount: number;
  }>;
  revenueByMethod: Array<{ method: string; label: string; amount: number }>;
  topPackages: Array<{ packageId: string; name: string; count: number }>;
}

const PIE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#94a3b8", "#ec4899", "#06b6d4"];

function computeRange(preset: Preset, custom: [Dayjs, Dayjs]): [Dayjs, Dayjs] {
  const d = dayjs();
  switch (preset) {
    case "day":
      return [d.startOf("day"), d.endOf("day")];
    case "month":
      return [d.startOf("month"), d.endOf("month")];
    case "year":
      return [d.startOf("year"), d.endOf("year")];
    case "custom":
      return custom;
    default:
      return [d.startOf("month"), d.endOf("month")];
  }
}

function fmtVnd(n: number) {
  return `${n.toLocaleString("vi-VN")} ₫`;
}

function formatAxisMoney(v: number) {
  const n = Number(v);
  if (!Number.isFinite(n) || n === 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)} tr`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)} k`;
  return n.toLocaleString("vi-VN");
}

export function AdminDashboardPage() {
  const [preset, setPreset] = useState<Preset>("month");
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("month"),
    dayjs().endOf("month"),
  ]);
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const activeRange = useMemo(() => computeRange(preset, customRange), [preset, customRange]);

  const handlePresetChange = (v: Preset) => {
    if (v === "custom") {
      setCustomRange(computeRange(preset, customRange));
    }
    setPreset(v);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const [from, to] = activeRange;
      const d = await apiGet<DashboardAnalytics>("/reports/dashboard/analytics", {
        from: from.format("YYYY-MM-DD"),
        to: to.format("YYYY-MM-DD"),
      });
      setData(d);
    } catch (e) {
      setErr(getErrorMessage(e));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [activeRange]);

  useEffect(() => {
    void load();
  }, [load]);

  const chartSeries = useMemo(
    () =>
      (data?.seriesByDay ?? []).map((row) => ({
        ...row,
        label: dayjs(row.date).format("DD/MM"),
      })),
    [data?.seriesByDay]
  );

  const pieData = useMemo(() => {
    const rows = data?.revenueByMethod ?? [];
    const sum = rows.reduce((s, r) => s + r.amount, 0);
    if (sum <= 0) return [];
    return rows.filter((r) => r.amount > 0);
  }, [data?.revenueByMethod]);

  const barPackages = useMemo(
    () =>
      (data?.topPackages ?? []).map((p) => ({
        name: p.name.length > 24 ? `${p.name.slice(0, 22)}…` : p.name,
        fullName: p.name,
        count: p.count,
      })),
    [data?.topPackages]
  );

  return (
    <div>
      <PageHeader
        title="Bảng quản trị"
        description="Thống kê và báo cáo theo khoảng thời gian — chỉ dành cho quản trị viên."
      />

      <Card className="mb-4" size="small">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <Segmented<Preset>
            value={preset}
            onChange={handlePresetChange}
            options={[
              { label: "Hôm nay", value: "day" },
              { label: "Tháng này", value: "month" },
              { label: "Năm nay", value: "year" },
              { label: "Tuỳ chọn", value: "custom" },
            ]}
          />
          <DatePicker.RangePicker
            value={activeRange}
            onChange={(v) => {
              if (v?.[0] && v[1]) {
                setCustomRange([v[0].startOf("day"), v[1].endOf("day")]);
                setPreset("custom");
              }
            }}
            format="DD/MM/YYYY"
            allowClear={false}
            disabled={preset !== "custom"}
          />
          <Typography.Text type="secondary" className="text-sm">
            {activeRange[0].format("DD/MM/YYYY")} — {activeRange[1].format("DD/MM/YYYY")}
            {data?.range?.timezone ? ` · ${data.range.timezone}` : ""}
          </Typography.Text>
        </div>
      </Card>

      {err && (
        <Typography.Paragraph type="danger" className="mb-4">
          {err}
        </Typography.Paragraph>
      )}

      <Spin spinning={loading}>
        <Row gutter={[16, 16]} className="mb-4">
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 flex items-center gap-2 text-violet-600">
                <TeamOutlined /> <span className="text-sm font-medium text-slate-600">Tổng hội viên</span>
              </div>
              <Statistic value={data?.summary.totalMembers ?? "—"} />
            </div>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 flex items-center gap-2 text-sky-600">
                <CalendarOutlined />{" "}
                <span className="text-sm font-medium text-slate-600">Gói đang hoạt động</span>
              </div>
              <Statistic value={data?.summary.activeSubscriptions ?? "—"} />
            </div>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 flex items-center gap-2 text-amber-600">
                <DollarOutlined />{" "}
                <span className="text-sm font-medium text-slate-600">Doanh thu trong kỳ</span>
              </div>
              <Statistic
                value={
                  data?.summary.revenueInRange != null
                    ? data.summary.revenueInRange.toLocaleString("vi-VN")
                    : "—"
                }
                suffix="₫"
              />
            </div>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 text-sm font-medium text-slate-600">Check-in trong kỳ</div>
              <Statistic value={data?.summary.checkInsInRange ?? "—"} />
            </div>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 flex items-center gap-2 text-emerald-600">
                <UserAddOutlined />{" "}
                <span className="text-sm font-medium text-slate-600">Hội viên mới</span>
              </div>
              <Statistic value={data?.summary.newMembersInRange ?? "—"} />
            </div>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 flex items-center gap-2 text-indigo-600">
                <ShoppingOutlined />{" "}
                <span className="text-sm font-medium text-slate-600">Giao dịch thanh toán</span>
              </div>
              <Statistic value={data?.summary.paymentsCount ?? "—"} />
            </div>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 text-sm font-medium text-slate-600">Lịch PT trong kỳ</div>
              <Statistic value={data?.summary.ptBookingsInRange ?? "—"} />
            </div>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <div className="stat-surface">
              <div className="mb-2 text-sm font-medium text-slate-600">Đăng ký lớp trong kỳ</div>
              <Statistic value={data?.summary.classEnrollmentsInRange ?? "—"} />
            </div>
          </Col>
        </Row>

        <Row gutter={[16, 16]} className="mb-4">
          <Col xs={24} lg={14}>
            <Card title="Doanh thu theo ngày" size="small">
              <div className="h-[300px] w-full min-h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fillRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#64748b" />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      stroke="#64748b"
                      tickFormatter={(v) => formatAxisMoney(Number(v))}
                    />
                    <Tooltip
                      formatter={(value) => [fmtVnd(Number(value ?? 0)), "Doanh thu"]}
                      labelFormatter={(_, p) => {
                        const row = p?.[0]?.payload as { date?: string } | undefined;
                        return row?.date ? dayjs(row.date).format("DD/MM/YYYY") : "";
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#6366f1"
                      strokeWidth={2}
                      fill="url(#fillRev)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </Col>
          <Col xs={24} lg={10}>
            <Card title="Check-in & hội viên mới theo ngày" size="small">
              <div className="h-[300px] w-full min-h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#64748b" />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="#64748b" />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} stroke="#64748b" />
                    <Tooltip
                      labelFormatter={(_, p) => {
                        const row = p?.[0]?.payload as { date?: string } | undefined;
                        return row?.date ? dayjs(row.date).format("DD/MM/YYYY") : "";
                      }}
                    />
                    <Legend />
                    <Bar yAxisId="left" dataKey="checkIns" name="Check-in" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="newMembers"
                      name="HV mới"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ r: 2 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]} className="mb-4">
          <Col xs={24} lg={10}>
            <Card title="Số giao dịch thanh toán theo ngày" size="small">
              <div className="h-[280px] w-full min-h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#64748b" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#64748b" />
                    <Tooltip
                      formatter={(value) => [Number(value ?? 0), "Giao dịch"]}
                      labelFormatter={(_, p) => {
                        const row = p?.[0]?.payload as { date?: string } | undefined;
                        return row?.date ? dayjs(row.date).format("DD/MM/YYYY") : "";
                      }}
                    />
                    <Bar dataKey="paymentsCount" name="Giao dịch" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </Col>
          <Col xs={24} lg={14}>
            <Card title="Doanh thu theo phương thức thanh toán" size="small">
              <div className="h-[280px] w-full min-h-[260px]">
                {pieData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-slate-500">
                    Chưa có doanh thu trong khoảng đã chọn
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="amount"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={96}
                        paddingAngle={2}
                        label={(props) =>
                          `${String(props.name ?? "")} ${(((props.percent ?? 0) as number) * 100).toFixed(0)}%`
                        }
                      >
                        {pieData.map((_, i) => (
                          <Cell key={pieData[i].method} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => fmtVnd(Number(value ?? 0))} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col span={24}>
            <Card title="Gói tập đăng ký nhiều nhất (trong kỳ)" size="small">
              <div className="h-[320px] w-full min-h-[280px]">
                {barPackages.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-slate-500">
                    Chưa có đăng ký gói trong khoảng đã chọn
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={barPackages}
                      layout="vertical"
                      margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} stroke="#64748b" />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tick={{ fontSize: 11 }}
                        stroke="#64748b"
                      />
                      <Tooltip
                        formatter={(value) => [Number(value ?? 0), "Lượt đăng ký"]}
                        labelFormatter={(_, p) => {
                          const row = p?.[0]?.payload as { fullName?: string } | undefined;
                          return row?.fullName ?? "";
                        }}
                      />
                      <Bar dataKey="count" name="Đăng ký" fill="#6366f1" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );
}
