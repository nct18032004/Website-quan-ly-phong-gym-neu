import { Alert, App, DatePicker, Input, Select, Space, Table, Tag, Typography } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiGetPaginated } from "@/api/client";
import type { ApiPaginated } from "@/api/types";
import type { ColumnsType } from "antd/es/table";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";
import { classScheduleStatusLabelVi } from "@/lib/statusLabels";

interface ScheduleRow {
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

/**
 * Hội viên xem & đăng ký lớp nhóm tại một nơi: /my-schedule (tab Danh sách lớp).
 */
export function ClassSchedulesPage() {
  const { user } = useAuth();
  const role = user?.role;

  if (role === "MEMBER") {
    return <Navigate to="/my-schedule?section=classes" replace />;
  }

  return <StaffTrainerClassSchedulesView />;
}

function StaffTrainerClassSchedulesView() {
  const { message } = App.useApp();

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("ALL");
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("day"),
    dayjs().add(30, "day").endOf("day"),
  ]);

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
      const res: ApiPaginated<ScheduleRow> = await apiGetPaginated<ScheduleRow>("/class-schedules", {
        page,
        limit,
        from: range[0].toISOString(),
        to: range[1].toISOString(),
        ...(status !== "ALL" ? { status } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [page, limit, range, status, search, message]);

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
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Typography.Title level={4} className="!mb-0 !mt-0">
          Lịch lớp nhóm
        </Typography.Title>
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
          />
        </Space>
      </div>

      <Alert
        type="info"
        showIcon
        className="!mb-4"
        message="Nhân viên / HLV xem toàn bộ lịch lớp. Hội viên đăng ký buổi học trong mục Lịch tập → tab Danh sách lớp nhóm."
      />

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
        scroll={{ x: 900 }}
      />
    </div>
  );
}
