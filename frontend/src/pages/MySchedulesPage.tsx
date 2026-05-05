import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Divider,
  Empty,
  Grid,
  List,
  Progress,
  Row,
  Select,
  Space,
  Statistic,
  Tabs,
  Tag,
  Typography,
} from "antd";
import type { CheckboxChangeEvent } from "antd";
import { CalendarOutlined, GiftOutlined, TeamOutlined, ThunderboltOutlined } from "@ant-design/icons";
import { apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import type { ApiPaginated, MemberReportOverview } from "@/api/types";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";
import {
  enrollmentStatusLabelVi,
  myScheduleItemStatusLabel,
  packageTypeLabelVi,
  ptBookingStatusSelectOptions,
  subscriptionStatusLabelVi,
} from "@/lib/statusLabels";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MemberGroupClassSchedulePanel } from "@/components/member/MemberGroupClassSchedulePanel";
import { PayInvoiceActions } from "@/components/member/PayInvoiceActions";
import type { SelectProps } from "antd";

type ClassScheduleRow = {
  id: string;
  roomName: string;
  startTime: string;
  endTime: string;
  maxCapacity: number;
  status: string;
  groupClass: { name: string };
  trainer?: { user: { fullName: string } } | null;
  _count?: { enrollments: number };
};

type MyEnrollmentRow = {
  id: string;
  scheduleId: string;
  status: string;
  checkInRequest: { status: string } | null;
  schedule: {
    id: string;
    roomName: string;
    startTime: string;
    endTime: string;
    maxCapacity: number;
    status: string;
    groupClass: { name: string };
    trainer?: { user: { fullName: string } } | null;
  };
};

type PtBookingRow = {
  id: string;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  trainer: { user: { fullName: string } };
};

function activeMemberSubscriptions(ov: MemberReportOverview | null) {
  return ov?.activeSubscriptions.filter((s) => s.status === "ACTIVE") ?? [];
}

function memberHasActiveGroupAccess(ov: MemberReportOverview | null): boolean {
  return activeMemberSubscriptions(ov).some((s) => s.package.includesGroupClasses);
}

type MyItem = {
  kind: "CLASS" | "PT";
  id: string;
  startTime: string;
  endTime: string;
  status: string;
  title: string;
  subtitle: string;
  roomName?: string;
  trainerName?: string;
  enrolledCount: number;
  maxCapacity: number;
  enrollmentId?: string;
  enrollmentStatus?: string;
  classCheckInStatus?: string | null;
};

function toClassItem(
  r: ClassScheduleRow,
  enroll?: { id: string; status: string; checkInRequest: { status: string } | null }
): MyItem {
  return {
    kind: "CLASS",
    id: r.id,
    startTime: r.startTime,
    endTime: r.endTime,
    status: r.status,
    title: r.groupClass.name,
    subtitle: r.trainer?.user.fullName ? `HLV: ${r.trainer.user.fullName}` : "Chưa có HLV",
    roomName: r.roomName,
    trainerName: r.trainer?.user.fullName ?? undefined,
    enrolledCount: r._count?.enrollments ?? 0,
    maxCapacity: r.maxCapacity,
    enrollmentId: enroll?.id,
    enrollmentStatus: enroll?.status,
    classCheckInStatus: enroll?.checkInRequest?.status ?? null,
  };
}

function fromEnrollmentOnly(e: MyEnrollmentRow): MyItem {
  const r = e.schedule;
  return {
    kind: "CLASS",
    id: r.id,
    startTime: r.startTime,
    endTime: r.endTime,
    status: r.status,
    title: r.groupClass.name,
    subtitle: r.trainer?.user.fullName ? `HLV: ${r.trainer.user.fullName}` : "Chưa có HLV",
    roomName: r.roomName,
    trainerName: r.trainer?.user.fullName ?? undefined,
    enrolledCount: 0,
    maxCapacity: r.maxCapacity,
    enrollmentId: e.id,
    enrollmentStatus: e.status,
    classCheckInStatus: e.checkInRequest?.status ?? null,
  };
}

function statusColor(status: string) {
  switch (status) {
    case "SCHEDULED":
    case "CONFIRMED":
      return "success";
    case "PENDING":
      return "processing";
    case "REJECTED":
    case "CANCELLED":
      return "error";
    default:
      return "default";
  }
}

export function MySchedulesPage() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [searchParams, setSearchParams] = useSearchParams();
  const hubTab: "timeline" | "classes" = searchParams.get("section") === "classes" ? "classes" : "timeline";
  const setHubTab = useCallback(
    (k: "timeline" | "classes") => {
      const next = new URLSearchParams(searchParams);
      if (k === "classes") next.set("section", "classes");
      else next.delete("section");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const [tab, setTab] = useState<"ALL" | "PT" | "CLASS">("ALL");
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<MyItem[]>([]);

  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("day"),
    dayjs().add(30, "day").endOf("day"),
  ]);
  const [onlyUpcoming, setOnlyUpcoming] = useState(true);

  const [loadingEnrollId, setLoadingEnrollId] = useState<string | null>(null);
  const [loadingCancelId, setLoadingCancelId] = useState<string | null>(null);
  const [ciByBooking, setCiByBooking] = useState<Record<string, string>>({});
  const [ciLoadingId, setCiLoadingId] = useState<string | null>(null);
  const [classCiLoadingId, setClassCiLoadingId] = useState<string | null>(null);

  const [ptStatus, setPtStatus] = useState<string>("ALL");
  const [memberOv, setMemberOv] = useState<MemberReportOverview | null>(null);
  const [classRegFilter, setClassRegFilter] = useState<"ALL" | "ENROLLED" | "OPEN">("ALL");

  const ptStatusOptions: SelectProps["options"] = useMemo(
    () => [{ value: "ALL", label: "Tất cả trạng thái" }, ...ptBookingStatusSelectOptions()],
    []
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const fromISO = range[0].toISOString();
      const toISO = range[1].toISOString();

      const emptyClassPage: ApiPaginated<ClassScheduleRow> = {
        success: true,
        message: "",
        data: [],
        meta: { page: 1, limit: 200, total: 0, totalPages: 0 },
      };

      let memberOverview: MemberReportOverview | null = null;
      if (user?.role === "MEMBER") {
        memberOverview = await apiGet<MemberReportOverview>("/reports/member-overview").catch(
          (): MemberReportOverview => ({
            activeSubscriptions: [],
            pendingPaymentSubscriptions: [],
            upcomingPtBookings: 0,
            pendingTrainerApprovals: 0,
          })
        );
        setMemberOv(memberOverview);
      }

      const skipGroupClasses =
        user?.role === "MEMBER" &&
        memberOverview !== null &&
        !memberHasActiveGroupAccess(memberOverview);

      const [classRes, myEnrollRes, ptRes] = await Promise.all([
        skipGroupClasses
          ? Promise.resolve(emptyClassPage)
          : apiGetPaginated<ClassScheduleRow>("/class-schedules", {
              page: 1,
              limit: 200,
              from: fromISO,
              to: toISO,
            }),
        skipGroupClasses
          ? Promise.resolve([] as MyEnrollmentRow[])
          : apiGet<MyEnrollmentRow[]>("/class-enrollments/me", { from: fromISO, to: toISO }).catch(
              () => [] as MyEnrollmentRow[]
            ),
        apiGetPaginated<PtBookingRow>("/pt-bookings", {
          page: 1,
          limit: 200,
          from: fromISO,
          to: toISO,
          ...(ptStatus !== "ALL" ? { status: ptStatus } : {}),
        }),
      ]);

      const enrollBySchedule = new Map<string, MyEnrollmentRow>();
      for (const e of myEnrollRes) {
        enrollBySchedule.set(e.scheduleId, e);
      }

      const fromMs = range[0].valueOf();
      const toMs = range[1].valueOf();
      const nowMs = dayjs().valueOf();

      const publicIds = new Set(classRes.data.map((r) => r.id));

      const classItems: MyItem[] = classRes.data.map((r) => {
        const en = enrollBySchedule.get(r.id);
        return toClassItem(r, en);
      });

      const orphanEnrollItems: MyItem[] = myEnrollRes
        .filter((e) => !publicIds.has(e.scheduleId))
        .map(fromEnrollmentOnly);

      const ptItems: MyItem[] = ptRes.data
        .map((b) => ({
          kind: "PT" as const,
          id: b.id,
          startTime: b.scheduledStart,
          endTime: b.scheduledEnd,
          status: b.status,
          title: "Buổi PT",
          subtitle: `HLV: ${b.trainer?.user.fullName ?? "—"}`,
          trainerName: b.trainer?.user.fullName ?? undefined,
          enrolledCount: 0,
          maxCapacity: 0,
        }))
        .filter((x) => {
          const st = dayjs(x.startTime).valueOf();
          const en = dayjs(x.endTime).valueOf();
          if (onlyUpcoming && en < nowMs) return false;
          return st >= fromMs && en <= toMs;
        });

      const filterTime = (x: MyItem) => {
        const st = dayjs(x.startTime).valueOf();
        const en = dayjs(x.endTime).valueOf();
        if (onlyUpcoming && en < nowMs) return false;
        return st >= fromMs && en <= toMs;
      };

      const mergedClass = [...classItems, ...orphanEnrollItems].filter(filterTime).filter(() => tab === "ALL" || tab === "CLASS");

      const normalizedPtItems = ptItems.filter(() => tab === "ALL" || tab === "PT");

      const merged = [...mergedClass, ...normalizedPtItems].sort(
        (a, b) => dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf()
      );
      setItems(merged);
    } finally {
      setLoading(false);
    }
  }, [onlyUpcoming, range, tab, ptStatus, user?.role]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (tab === "PT") setClassRegFilter("ALL");
  }, [tab]);

  const displayedItems = useMemo(() => {
    if (tab === "PT" || classRegFilter === "ALL") return items;
    return items.filter((it) => {
      if (it.kind === "PT") return tab === "ALL";
      if (classRegFilter === "ENROLLED") {
        return it.enrollmentStatus === "ENROLLED" || it.enrollmentStatus === "ATTENDED";
      }
      return it.status === "SCHEDULED" && (!it.enrollmentId || it.enrollmentStatus !== "ENROLLED");
    });
  }, [items, tab, classRegFilter]);

  const scheduleStats = useMemo(() => {
    let classTotal = 0;
    let classEnrolled = 0;
    let classOpen = 0;
    let ptTotal = 0;
    for (const it of displayedItems) {
      if (it.kind === "PT") {
        ptTotal++;
        continue;
      }
      classTotal++;
      if (it.enrollmentStatus === "ENROLLED" || it.enrollmentStatus === "ATTENDED") classEnrolled++;
      if (it.status === "SCHEDULED" && (!it.enrollmentId || it.enrollmentStatus !== "ENROLLED")) classOpen++;
    }
    return { classTotal, classEnrolled, classOpen, ptTotal, total: displayedItems.length };
  }, [displayedItems]);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, MyItem[]>();
    for (const it of displayedItems) {
      const key = dayjs(it.startTime).format("YYYY-MM-DD");
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(it);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [displayedItems]);

  const formatDayHeading = (ymd: string) => {
    const d = new Date(`${ymd}T12:00:00`);
    return new Intl.DateTimeFormat("vi-VN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await apiGet<{ bookingId?: string; booking?: { id: string }; status: string }[]>(
          "/pt-check-in-requests/me"
        );
        if (cancelled) return;
        const m: Record<string, string> = {};
        for (const r of rows) {
          const bid = r.bookingId ?? r.booking?.id;
          if (bid) m[bid] = r.status;
        }
        setCiByBooking(m);
      } catch {
        if (!cancelled) setCiByBooking({});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchData]);

  const canEnroll = useCallback((item: MyItem) => {
    if (item.kind !== "CLASS") return false;
    if (item.enrollmentId && item.enrollmentStatus === "ENROLLED") return false;
    if (item.status !== "SCHEDULED") return false;
    return item.enrolledCount < item.maxCapacity;
  }, []);

  const canCancelClass = useCallback((item: MyItem) => {
    if (item.kind !== "CLASS" || !item.enrollmentId) return false;
    if (item.enrollmentStatus !== "ENROLLED") return false;
    return dayjs().isBefore(dayjs(item.startTime));
  }, []);

  const canClassCheckIn = useCallback((item: MyItem) => {
    if (item.kind !== "CLASS" || !item.enrollmentId) return false;
    if (item.enrollmentStatus !== "ENROLLED") return false;
    if (item.status !== "SCHEDULED") return false;
    if (!dayjs().isSame(dayjs(item.startTime), "day")) return false;
    return true;
  }, []);

  const requestPtCheckIn = useCallback(
    async (bookingId: string) => {
      setCiLoadingId(bookingId);
      try {
        await apiPost("/pt-check-in-requests/request", { bookingId });
        message.success("Đã gửi yêu cầu check-in PT");
        setCiByBooking((prev) => ({ ...prev, [bookingId]: "PENDING" }));
      } catch (e) {
        message.error(getErrorMessage(e));
      } finally {
        setCiLoadingId(null);
      }
    },
    [message]
  );

  const requestClassCheckIn = useCallback(
    async (enrollmentId: string) => {
      setClassCiLoadingId(enrollmentId);
      try {
        await apiPost("/class-check-in-requests/request", { enrollmentId });
        message.success("Đã gửi yêu cầu check-in lớp nhóm — HLV sẽ duyệt");
        await fetchData();
      } catch (e) {
        message.error(getErrorMessage(e));
      } finally {
        setClassCiLoadingId(null);
      }
    },
    [fetchData, message]
  );

  const onEnroll = useCallback(
    async (scheduleId: string) => {
      setLoadingEnrollId(scheduleId);
      try {
        await apiPost("/class-enrollments", { scheduleId });
        message.success("Đăng ký lớp thành công");
        await fetchData();
      } catch (e) {
        message.error(getErrorMessage(e));
      } finally {
        setLoadingEnrollId(null);
      }
    },
    [fetchData, message]
  );

  const onCancelEnrollment = useCallback(
    async (enrollmentId: string) => {
      setLoadingCancelId(enrollmentId);
      try {
        await apiPatch(`/class-enrollments/${enrollmentId}/cancel`, {});
        message.success("Đã hủy đăng ký lớp");
        await fetchData();
      } catch (e) {
        message.error(getErrorMessage(e));
      } finally {
        setLoadingCancelId(null);
      }
    },
    [fetchData, message]
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Typography.Title level={4} className="!mb-1 !mt-0">
            Lịch tập của tôi
          </Typography.Title>
          <Typography.Paragraph type="secondary" className="!mb-0 !max-w-3xl !text-sm">
            Xin chào <strong>{user?.fullName}</strong> — một trang cho cả <strong>dòng thời gian</strong> (lớp + PT đã ghi danh)
            và <strong>danh sách lớp nhóm</strong> để tìm buổi học. Cột trái: quyền lợi theo gói đang hiệu lực.
          </Typography.Paragraph>
        </div>
        <Space wrap>
          <Button type="primary" icon={<ThunderboltOutlined />} onClick={() => navigate("/pt-bookings")}>
            Đặt lịch PT
          </Button>
          <Button icon={<CalendarOutlined />} onClick={() => setHubTab("classes")}>
            Danh sách lớp nhóm
          </Button>
        </Space>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {user?.role === "MEMBER" && memberOv ? (
          <aside className="w-full shrink-0 space-y-3 lg:sticky lg:top-4 lg:w-[300px]">
            <Typography.Title level={5} className="!mb-0 !mt-0">
              Gói & quyền lợi
            </Typography.Title>
            <Typography.Text type="secondary" className="text-xs">
              Áp dụng khi đăng ký lớp nhóm hoặc dùng buổi PT trong gói.
            </Typography.Text>

            {activeMemberSubscriptions(memberOv).length === 0 ? (
              <Card size="small" className="rounded-xl border-dashed border-slate-200 bg-slate-50/80">
                <Typography.Text type="secondary">Chưa có gói ACTIVE trong kỳ hiện tại.</Typography.Text>
                <div className="mt-2">
                  <Button type="link" size="small" className="!px-0" onClick={() => navigate("/packages")}>
                    Xem gói tập
                  </Button>
                </div>
              </Card>
            ) : (
              activeMemberSubscriptions(memberOv).map((sub) => {
                const pkg = sub.package;
                const ptIncluded = pkg.ptSessionsIncluded > 0;
                const rem = sub.remainingPtSessions;
                return (
                  <Card
                    key={sub.id}
                    size="small"
                    className="rounded-xl border-slate-200/90 shadow-sm"
                    title={<span className="text-sm font-semibold text-slate-800">{pkg.name}</span>}
                    extra={
                      <Tag color={sub.status === "ACTIVE" ? "green" : "orange"}>
                        {subscriptionStatusLabelVi(sub.status)}
                      </Tag>
                    }
                  >
                    <div className="space-y-2 text-xs text-slate-600">
                      <div>
                        <span className="text-slate-400">Loại gói</span> · {packageTypeLabelVi(pkg.packageType)}
                      </div>
                      <div>
                        <span className="text-slate-400">Hiệu lực</span> · {dayjs(sub.startDate).format("DD/MM/YYYY")} →{" "}
                        {dayjs(sub.endDate).format("DD/MM/YYYY")}
                      </div>
                      <Space size={[4, 4]} wrap>
                        {pkg.includesGroupClasses ? (
                          <Tag icon={<TeamOutlined />} color="blue">
                            Lớp nhóm
                          </Tag>
                        ) : (
                          <Tag color="default">Không kèm lớp nhóm</Tag>
                        )}
                        {ptIncluded ? (
                          <Tag icon={<ThunderboltOutlined />} color="purple">
                            PT: còn {rem ?? "—"} / {pkg.ptSessionsIncluded} buổi
                          </Tag>
                        ) : (
                          <Tag color="default">Gói không kèm PT</Tag>
                        )}
                        {pkg.maxGroupClassesPerMonth != null ? (
                          <Tag>Tối đa {pkg.maxGroupClassesPerMonth} lớp nhóm/tháng</Tag>
                        ) : null}
                      </Space>
                      <Divider className="!my-2" />
                      <Button
                        type="link"
                        size="small"
                        className="!h-auto !px-0 !py-0"
                        onClick={() =>
                          navigate(`/packages?detailPackage=${encodeURIComponent(pkg.id)}`)
                        }
                      >
                        Chi tiết gói
                      </Button>
                    </div>
                  </Card>
                );
              })
            )}

            {(memberOv.pendingPaymentSubscriptions?.length ?? 0) > 0 ? (
              <Alert
                type="warning"
                showIcon
                className="text-xs"
                message="Gói chờ thanh toán"
                description={
                  <div className="space-y-2">
                    {memberOv.pendingPaymentSubscriptions.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col gap-2 rounded-md border border-amber-100/90 bg-white/70 px-2 py-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-slate-800">{p.package.name}</span>
                          {p.pendingInvoice ? (
                            <PayInvoiceActions
                              invoiceId={p.pendingInvoice.id}
                              size="small"
                              onSuccess={() => void fetchData()}
                            />
                          ) : (
                            <Typography.Link className="!text-xs" onClick={() => navigate("/account")}>
                              Hóa đơn tại Tài khoản
                            </Typography.Link>
                          )}
                        </div>
                        {p.pendingInvoice ? (
                          <span className="text-[11px] text-slate-500">
                            {p.pendingInvoice.invoiceNumber} ·{" "}
                            {Number(p.pendingInvoice.totalAmount).toLocaleString("vi-VN")} ₫
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                }
              />
            ) : null}

            <Card size="small" title="Lối tắt" className="rounded-xl border-slate-200/90 shadow-sm">
              <Space direction="vertical" className="w-full" size="small">
                <Button block icon={<GiftOutlined />} onClick={() => navigate("/my-subscriptions")}>
                  Gói đăng ký của tôi
                </Button>
                <Button block onClick={() => navigate("/gym-check-in")}>
                  Check-in phòng gym
                </Button>
              </Space>
            </Card>
          </aside>
        ) : null}

        <div className="min-w-0 flex-1 space-y-4">
          <Tabs
            activeKey={hubTab}
            onChange={(k) => setHubTab(k as "timeline" | "classes")}
            className="member-schedule-hub-tabs"
            items={[
              {
                key: "timeline",
                label: "Dòng thời gian",
                children: (
                  <div className="space-y-4 pt-1">
          <Row gutter={[12, 12]}>
            <Col xs={12} sm={6}>
              <Card size="small" className="rounded-xl border-slate-100 shadow-sm">
                <Statistic title="Buổi đang xem" value={scheduleStats.total} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" className="rounded-xl border-slate-100 shadow-sm">
                <Statistic title="Lớp đã ghi danh" value={scheduleStats.classEnrolled} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" className="rounded-xl border-slate-100 shadow-sm">
                <Statistic title="Lớp còn có thể đăng ký" value={scheduleStats.classOpen} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" className="rounded-xl border-slate-100 shadow-sm">
                <Statistic title="Buổi PT" value={scheduleStats.ptTotal} />
              </Card>
            </Col>
          </Row>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                style={isMobile ? { width: "100%" } : { minWidth: 200 }}
                value={tab}
                onChange={(v) => setTab(v)}
                options={[
                  { value: "ALL", label: "Tất cả (lớp + PT)" },
                  { value: "PT", label: "Chỉ PT" },
                  { value: "CLASS", label: "Chỉ lớp nhóm" },
                ]}
              />

              <Select
                style={isMobile ? { width: "100%" } : { minWidth: 240 }}
                value={classRegFilter}
                disabled={tab === "PT"}
                onChange={(v) => setClassRegFilter(v)}
                options={[
                  { value: "ALL", label: "Mọi buổi lớp" },
                  { value: "ENROLLED", label: "Lớp đã đăng ký / đã tham gia" },
                  { value: "OPEN", label: "Lớp còn có thể đăng ký" },
                ]}
              />

              <DatePicker.RangePicker
                style={isMobile ? { width: "100%" } : undefined}
                value={range}
                onChange={(v) => {
                  if (!v?.[0] || !v[1]) return;
                  setRange([v[0], v[1]]);
                }}
                format="DD/MM/YYYY"
              />
              <Checkbox
                checked={onlyUpcoming}
                onChange={(e: CheckboxChangeEvent) => setOnlyUpcoming(e.target.checked)}
              >
                Chỉ sắp diễn ra
              </Checkbox>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                style={isMobile ? { width: "100%" } : { minWidth: 220 }}
                value={ptStatus}
                onChange={(v) => setPtStatus(v)}
                options={ptStatusOptions}
              />
            </div>
          </div>

          <Typography.Paragraph type="secondary" className="!mb-0 !text-xs !leading-relaxed">
            <strong>Lớp nhóm:</strong> trong <strong>ngày diễn ra buổi học</strong>, bấm &quot;Check-in lớp&quot; để HLV xác nhận.
            Check-in PT cho buổi đã xác nhận. <strong>Chỉ vào phòng tập</strong> —{" "}
            <Typography.Link onClick={() => navigate("/gym-check-in")}>Check-in phòng gym</Typography.Link>.
          </Typography.Paragraph>

          {user?.role === "MEMBER" && memberHasActiveGroupAccess(memberOv) ? (
            <Alert
              type="success"
              showIcon
              className="!mb-0"
              message={
                <span>
                  Gói có quyền lớp nhóm:{" "}
                  <strong>
                    {activeMemberSubscriptions(memberOv)
                      .filter((s) => s.package.includesGroupClasses)
                      .map((s) => `${s.package.name} (đến ${dayjs(s.endDate).format("DD/MM/YYYY")})`)
                      .join(" · ")}
                  </strong>
                  . Tab <strong>Dòng thời gian</strong> gom buổi theo ngày; tab{" "}
                  <strong>Danh sách lớp nhóm</strong> giúp tìm môn/phòng nhanh hơn.
                </span>
              }
            />
          ) : null}
          {user?.role === "MEMBER" &&
          activeMemberSubscriptions(memberOv).length > 0 &&
          !memberHasActiveGroupAccess(memberOv) ? (
            <Alert
              type="warning"
              showIcon
              className="!mb-0"
              message={
                <span>
                  Bạn đang có{" "}
                  <strong>{activeMemberSubscriptions(memberOv).map((s) => s.package.name).join(" · ")}</strong> nhưng{" "}
                  <strong>không có gói nào gồm lớp nhóm</strong> — phần lớp nhóm sẽ trống; vẫn xem được lịch PT (nếu có).
                </span>
              }
              action={
                <Button size="small" type="primary" onClick={() => navigate("/packages")}>
                  Xem gói tập
                </Button>
              }
            />
          ) : null}
          {user?.role === "MEMBER" && memberOv && activeMemberSubscriptions(memberOv).length === 0 ? (
            <Alert
              type="info"
              showIcon
              className="!mb-0"
              message="Chưa có gói ACTIVE đang hiệu lực — đăng ký gói để tham gia lớp nhóm (nếu gói cho phép) và đặt lịch PT."
              action={
                <Button size="small" type="primary" onClick={() => navigate("/packages")}>
                  Xem gói tập
                </Button>
              }
            />
          ) : null}

          {loading ? (
            <div className="py-10 text-center text-slate-500">Đang tải...</div>
          ) : displayedItems.length === 0 ? (
            <Empty description="Không có lịch trong bộ lọc này" />
          ) : (
        <div className="space-y-8">
          {groupedByDay.map(([ymd, dayItems]) => (
            <div key={ymd}>
              <div className="schedule-day-heading mb-3 border-b border-slate-200/90 pb-2">
                <Typography.Title level={5} className="!mb-0 !text-slate-800">
                  {formatDayHeading(ymd)}
                </Typography.Title>
                <Typography.Text type="secondary" className="text-xs">
                  {dayItems.length} buổi
                </Typography.Text>
              </div>
              <List<MyItem>
                itemLayout="horizontal"
                dataSource={dayItems}
                renderItem={(item) => {
                  const start = dayjs(item.startTime);
                  const end = dayjs(item.endTime);

                  const header = item.kind === "CLASS" ? "LỚP NHÓM" : "PT";
                  const tagColor = statusColor(item.status);

                  return (
                    <List.Item
                      className="!rounded-xl !border !border-slate-100 !bg-white !px-4 !py-3 !shadow-sm"
                      actions={[
                        item.kind === "CLASS" ? (
                          <Space key="cl" size={4} wrap className="justify-end">
                            {item.enrollmentId && item.enrollmentStatus === "ENROLLED" ? (
                              <Tag color="blue">Đã đăng ký</Tag>
                            ) : null}
                            {item.enrollmentId && item.enrollmentStatus === "ATTENDED" ? (
                              <Tag color="success">Đã tham gia</Tag>
                            ) : null}
                            {canCancelClass(item) ? (
                              <Button
                                size="small"
                                danger
                                type="default"
                                loading={loadingCancelId === item.enrollmentId}
                                onClick={() => item.enrollmentId && onCancelEnrollment(item.enrollmentId)}
                              >
                                Hủy đăng ký
                              </Button>
                            ) : null}
                            {canClassCheckIn(item) ? (
                              item.classCheckInStatus === "APPROVED" ? (
                                <Tag color="success">Đã check-in lớp</Tag>
                              ) : item.classCheckInStatus === "PENDING" ? (
                                <Tag color="processing">Chờ HLV duyệt</Tag>
                              ) : item.classCheckInStatus === "REJECTED" ? (
                                <Tag color="error">Check-in bị từ chối</Tag>
                              ) : (
                                <Button
                                  type="primary"
                                  size="small"
                                  loading={classCiLoadingId === item.enrollmentId}
                                  onClick={() => item.enrollmentId && requestClassCheckIn(item.enrollmentId)}
                                >
                                  Check-in lớp
                                </Button>
                              )
                            ) : null}
                            <Button
                              key="enroll"
                              type={item.enrollmentId ? "default" : "primary"}
                              size="small"
                              disabled={!canEnroll(item)}
                              loading={loadingEnrollId === item.id}
                              onClick={() => onEnroll(item.id)}
                            >
                              {item.enrollmentId && item.enrollmentStatus === "ENROLLED"
                                ? "Đã có vé"
                                : item.status === "SCHEDULED"
                                  ? item.enrolledCount < item.maxCapacity
                                    ? "Đăng ký"
                                    : "Đã đủ chỗ"
                                  : "Không khả dụng"}
                            </Button>
                          </Space>
                        ) : (
                          <Space key="pt" size={4} wrap>
                            <Button type="default" size="small" onClick={() => navigate("/pt-bookings")}>
                              Chi tiết
                            </Button>
                            {item.status === "CONFIRMED" && dayjs(item.startTime).isSame(dayjs(), "day") ? (
                              ciByBooking[item.id] === "APPROVED" ? (
                                <Tag color="success">Đã check-in PT</Tag>
                              ) : ciByBooking[item.id] === "PENDING" ? (
                                <Tag color="processing">Chờ HLV duyệt</Tag>
                              ) : ciByBooking[item.id] === "REJECTED" ? (
                                <Tag color="error">Từ chối</Tag>
                              ) : (
                                <Button
                                  type="primary"
                                  size="small"
                                  loading={ciLoadingId === item.id}
                                  onClick={() => requestPtCheckIn(item.id)}
                                >
                                  Check-in PT
                                </Button>
                              )
                            ) : null}
                          </Space>
                        ),
                      ]}
                    >
                      <List.Item.Meta
                        title={
                          <div className="flex flex-wrap items-center gap-2">
                            <Tag color={tagColor}>{header}</Tag>
                            <span className="font-medium">{item.title}</span>
                            <Tag color={tagColor} className="!ml-0">
                              {myScheduleItemStatusLabel(item.kind, item.status)}
                            </Tag>
                          </div>
                        }
                        description={
                          <div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="text-slate-600">
                                {start.format("HH:mm")} – {end.format("HH:mm")}
                              </span>
                              {item.kind === "CLASS" && item.roomName ? (
                                <span className="text-slate-600">Phòng: {item.roomName}</span>
                              ) : null}
                              {item.subtitle ? <span className="text-slate-600">{item.subtitle}</span> : null}
                            </div>
                            {item.kind === "CLASS" && item.enrollmentStatus ? (
                              <div className="mt-2">
                                <Tag className="!mr-0">{enrollmentStatusLabelVi(item.enrollmentStatus)}</Tag>
                              </div>
                            ) : null}
                            {item.kind === "CLASS" && item.maxCapacity > 0 ? (
                              <div className="mt-2 max-w-xs">
                                <Progress
                                  percent={Math.min(
                                    100,
                                    Math.round((item.enrolledCount / item.maxCapacity) * 100)
                                  )}
                                  size="small"
                                  format={() => `${item.enrolledCount}/${item.maxCapacity} chỗ`}
                                  strokeColor={
                                    item.enrolledCount >= item.maxCapacity ? "#f97316" : undefined
                                  }
                                />
                              </div>
                            ) : null}
                          </div>
                        }
                      />
                    </List.Item>
                  );
                }}
              />
            </div>
          ))}
        </div>
      )}
                  </div>
                ),
              },
              {
                key: "classes",
                label: "Danh sách lớp nhóm",
                children: (
                  <div className="pt-1">
                    <MemberGroupClassSchedulePanel
                      onAfterEnrollChange={() => void fetchData()}
                      onGoToTimeline={() => setHubTab("timeline")}
                    />
                  </div>
                ),
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
