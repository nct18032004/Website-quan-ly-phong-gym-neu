import { Alert, App, Button, DatePicker, Input, Select, Space, Table, Tag, Typography } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGet, apiGetPaginated, apiPost } from "@/api/client";
import type { ApiPaginated, MemberReportOverview as MemberOverview } from "@/api/types";
import type { ColumnsType } from "antd/es/table";
import { getErrorMessage } from "@/lib/error";
import { classScheduleStatusLabelVi, enrollmentStatusLabelVi } from "@/lib/statusLabels";

export interface ScheduleRow {
  id: string;
  roomName: string;
  startTime: string;
  endTime: string;
  maxCapacity: number;
  status: string;
  groupClass: { name: string };
  trainer?: { user: { fullName: string } } | null;
  _count?: { enrollments: number };
}

function activeMemberSubscriptions(ov: MemberOverview | null) {
  return ov?.activeSubscriptions.filter((s) => s.status === "ACTIVE") ?? [];
}

function memberHasActiveGroupAccess(ov: MemberOverview | null): boolean {
  return activeMemberSubscriptions(ov).some((s) => s.package.includesGroupClasses);
}

type Props = {
  /** Gọi sau khi đăng ký / làm mới dữ liệu — ví dụ refetch timeline ở tab khác */
  onAfterEnrollChange?: () => void;
  /** Khi đã ở trong Lịch tập, chuyển sang tab timeline thay vì điều hướng */
  onGoToTimeline?: () => void;
  className?: string;
};

export function MemberGroupClassSchedulePanel({ onAfterEnrollChange, onGoToTimeline, className }: Props) {
  const { message } = App.useApp();

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("ALL");
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("day"),
    dayjs().add(30, "day").endOf("day"),
  ]);
  const [memberOv, setMemberOv] = useState<MemberOverview | null>(null);
  const [myEnrollmentBySchedule, setMyEnrollmentBySchedule] = useState<Record<string, string>>({});

  const memberMayEnrollGroup = memberHasActiveGroupAccess(memberOv);

  const statusOptions = useMemo(
    () => [
      { value: "ALL", label: "Tất cả trạng thái" },
      { value: "SCHEDULED", label: classScheduleStatusLabelVi("SCHEDULED") },
      { value: "CANCELLED", label: classScheduleStatusLabelVi("CANCELLED") },
    ],
    []
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const emptyPage: ApiPaginated<ScheduleRow> = {
        success: true,
        message: "",
        data: [],
        meta: { page: 1, limit, total: 0, totalPages: 0 },
      };

      const overview = await apiGet<MemberOverview>("/reports/member-overview").catch(
        (): MemberOverview => ({
          activeSubscriptions: [],
          pendingPaymentSubscriptions: [],
          upcomingPtBookings: 0,
          pendingTrainerApprovals: 0,
        })
      );
      setMemberOv(overview);

      const skipList = !memberHasActiveGroupAccess(overview);

      const res = skipList
        ? emptyPage
        : await apiGetPaginated<ScheduleRow>("/class-schedules", {
            page,
            limit,
            from: range[0].toISOString(),
            to: range[1].toISOString(),
            ...(status !== "ALL" ? { status } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
          });
      setRows(res.data);
      setTotal(res.meta.total);

      if (!skipList) {
        const mine = await apiGet<Array<{ scheduleId: string; status: string }>>("/class-enrollments/me", {
          from: range[0].toISOString(),
          to: range[1].toISOString(),
        }).catch(() => []);
        const m: Record<string, string> = {};
        for (const e of mine) {
          m[e.scheduleId] = e.status;
        }
        setMyEnrollmentBySchedule(m);
      } else {
        setMyEnrollmentBySchedule({});
      }
    } finally {
      setLoading(false);
    }
  }, [page, limit, range, status, search]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const columns: ColumnsType<ScheduleRow> = [
    { title: "Môn", key: "gc", render: (_, r) => r.groupClass.name },
    { title: "Phòng", dataIndex: "roomName" },
    {
      title: "Bắt đầu",
      key: "st",
      render: (_, r) => dayjs(r.startTime).format("DD/MM/YYYY HH:mm"),
    },
    {
      title: "Kết thúc",
      key: "en",
      render: (_, r) => dayjs(r.endTime).format("HH:mm"),
    },
    {
      title: "HLV",
      key: "tr",
      render: (_, r) => r.trainer?.user.fullName ?? "—",
    },
    {
      title: "Chỗ",
      key: "cap",
      render: (_, r) => `${r._count?.enrollments ?? 0} / ${r.maxCapacity}`,
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 100,
      render: (s: string) => <Tag>{classScheduleStatusLabelVi(s)}</Tag>,
    },
    {
      title: "",
      key: "act",
      width: 168,
      fixed: "right",
      render: (_, r) => {
        const enrolledCount = r._count?.enrollments ?? 0;
        const hasRemaining = enrolledCount < r.maxCapacity;

        const mySt = myEnrollmentBySchedule[r.id];
        if (mySt === "ENROLLED" || mySt === "ATTENDED") {
          return (
            <Space direction="vertical" size={4} className="w-full">
              <Tag color={mySt === "ATTENDED" ? "success" : "blue"}>{enrollmentStatusLabelVi(mySt)}</Tag>
              <Typography.Link className="text-xs" onClick={() => onGoToTimeline?.()}>
                Xem trên dòng thời gian
              </Typography.Link>
            </Space>
          );
        }

        const disabled = !memberMayEnrollGroup || r.status !== "SCHEDULED" || !hasRemaining;
        const buttonText = !memberMayEnrollGroup
          ? "Cần gói"
          : r.status !== "SCHEDULED"
            ? "Không khả dụng"
            : hasRemaining
              ? "Đăng ký"
              : "Đã đủ chỗ";
        return (
          <Button
            type="primary"
            size="small"
            loading={enrollingId === r.id}
            disabled={disabled}
            onClick={async () => {
              setEnrollingId(r.id);
              try {
                await apiPost("/class-enrollments", { scheduleId: r.id });
                message.success("Đăng ký lớp thành công");
                await fetchData();
                onAfterEnrollChange?.();
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setEnrollingId(null);
              }
            }}
          >
            {buttonText}
          </Button>
        );
      },
    },
  ];

  return (
    <div className={className}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Typography.Title level={5} className="!mb-1 !mt-0 !text-slate-800">
            Tìm & đăng ký lớp nhóm
          </Typography.Title>
          <Typography.Paragraph type="secondary" className="!mb-0 !max-w-2xl !text-xs !leading-relaxed">
            Bảng đầy đủ có lọc theo ngày và tên môn — cùng khoảng thời gian với tab &quot;Dòng thời gian&quot;. Sau khi ghi
            danh, chuyển sang dòng thời gian để check-in trong ngày học.
          </Typography.Paragraph>
        </div>
        <Space wrap>
          <Input.Search
            allowClear
            placeholder="Tìm theo môn/phòng..."
            style={{ width: 260 }}
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
          <Select
            value={status}
            onChange={(v) => {
              setPage(1);
              setStatus(v);
            }}
            options={statusOptions}
            style={{ width: 180 }}
          />
          <DatePicker.RangePicker
            value={range}
            onChange={(v) => {
              if (!v?.[0] || !v[1]) return;
              setPage(1);
              setRange([v[0], v[1]]);
            }}
            format="DD/MM/YYYY"
          />
        </Space>
      </div>

      {memberOv && activeMemberSubscriptions(memberOv).length === 0 ? (
        <Alert
          type="info"
          showIcon
          className="!mb-4"
          message="Bạn chưa có gói ACTIVE đang hiệu lực — không hiển thị lịch lớp nhóm mở đăng ký. Đăng ký gói có quyền lớp nhóm để xem và đăng ký buổi học."
        />
      ) : null}
      {activeMemberSubscriptions(memberOv).length > 0 && !memberHasActiveGroupAccess(memberOv) ? (
        <Alert
          type="warning"
          showIcon
          className="!mb-4"
          message={
            <span>
              Gói đang hiệu lực của bạn{" "}
              <strong>{activeMemberSubscriptions(memberOv).map((s) => s.package.name).join(" · ")}</strong> không bao gồm
              lớp nhóm — nâng cấp hoặc mua thêm gói có lớp nhóm để đăng ký buổi học.
            </span>
          }
        />
      ) : null}
      {memberMayEnrollGroup ? (
        <Alert
          type="success"
          showIcon
          className="!mb-4"
          message={
            <span>
              Gói có quyền lớp nhóm:{" "}
              <strong>
                {activeMemberSubscriptions(memberOv)
                  .filter((s) => s.package.includesGroupClasses)
                  .map((s) => `${s.package.name} (đến ${dayjs(s.endDate).format("DD/MM/YYYY")})`)
                  .join(" · ")}
              </strong>
              . Hiển thị các buổi bạn được phép đăng ký theo quyền lợi gói.
            </span>
          }
        />
      ) : null}

      <Table<ScheduleRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page,
          pageSize: limit,
          total,
          showSizeChanger: false,
          onChange: (p) => setPage(p),
        }}
        scroll={{ x: 980 }}
      />
    </div>
  );
}
