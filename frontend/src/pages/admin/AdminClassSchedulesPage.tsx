import { EyeOutlined, PlusOutlined, StopOutlined } from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { classScheduleStatusLabelVi, enrollmentStatusLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface ScheduleRow {
  id: string;
  roomName: string;
  startTime: string;
  endTime: string;
  maxCapacity: number;
  minCapacity?: number;
  status: string;
  groupClass: { id: string; name: string };
  trainer?: { id: string; user: { fullName: string } } | null;
  _count?: { enrollments: number };
}

interface ScheduleDetail {
  id: string;
  roomName: string;
  startTime: string;
  endTime: string;
  maxCapacity: number;
  minCapacity: number;
  status: string;
  cancelReason?: string | null;
  groupClass: { id: string; name: string; defaultDurationMinutes?: number };
  trainer?: { user: { fullName: string; email?: string | null } } | null;
  enrollments: Array<{
    id: string;
    status: string;
    enrolledAt: string;
    member: { user: { fullName: string; email: string } };
  }>;
}

interface GcOpt {
  id: string;
  name: string;
}

interface TrainerOpt {
  id: string;
  user: { fullName: string };
}

const STATUSES = ["", "SCHEDULED", "CANCELLED", "COMPLETED"] as const;

export function AdminClassSchedulesPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("");
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("day"),
    dayjs().add(30, "day").endOf("day"),
  ]);
  const [createOpen, setCreateOpen] = useState(false);
  const [cancelRow, setCancelRow] = useState<ScheduleRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingOpt, setLoadingOpt] = useState(false);
  const [groupClasses, setGroupClasses] = useState<GcOpt[]>([]);
  const [trainers, setTrainers] = useState<TrainerOpt[]>([]);
  const [form] = Form.useForm();
  const [cancelForm] = Form.useForm();
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<ScheduleDetail | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<ScheduleRow>("/class-schedules", {
        page,
        limit: pageSize,
        from: range[0].toISOString(),
        to: range[1].toISOString(),
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status, range]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const pageStats = useMemo(() => {
    let scheduled = 0;
    let enrolledSeats = 0;
    for (const r of rows) {
      if (r.status === "SCHEDULED") scheduled++;
      enrolledSeats += r._count?.enrollments ?? 0;
    }
    return { scheduled, enrolledSeats };
  }, [rows]);

  const openDetail = async (id: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const d = await apiGet<ScheduleDetail>(`/class-schedules/${id}`);
      setDetail(d);
    } catch (e) {
      message.error(getErrorMessage(e));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreate = async () => {
    setCreateOpen(true);
    setLoadingOpt(true);
    try {
      const [gc, tr] = await Promise.all([
        apiGetPaginated<GcOpt>("/group-classes", { limit: 200, activeOnly: true }),
        apiGetPaginated<TrainerOpt>("/trainers", { limit: 200, activeOnly: true }),
      ]);
      setGroupClasses(gc.data);
      setTrainers(tr.data);
    } finally {
      setLoadingOpt(false);
    }
  };

  const setQuickRange = (kind: "week" | "month") => {
    setPage(1);
    const start = dayjs().startOf("day");
    if (kind === "week") {
      setRange([start, start.add(7, "day").endOf("day")]);
    } else {
      setRange([start.startOf("month"), start.endOf("month").endOf("day")]);
    }
  };

  const enrollmentColumns: ColumnsType<ScheduleDetail["enrollments"][0]> = [
    {
      title: "Hội viên",
      key: "n",
      render: (_, e) => e.member.user.fullName,
    },
    {
      title: "Email",
      key: "em",
      ellipsis: true,
      render: (_, e) => e.member.user.email,
    },
    {
      title: "TT ghi danh",
      key: "st",
      width: 130,
      render: (_, e) => <Tag>{enrollmentStatusLabelVi(e.status)}</Tag>,
    },
    {
      title: "Đăng ký lúc",
      key: "at",
      width: 140,
      render: (_, e) => dayjs(e.enrolledAt).format("DD/MM/YYYY HH:mm"),
    },
  ];

  const columns: ColumnsType<ScheduleRow> = [
    { title: "Môn", key: "gc", ellipsis: true, render: (_, r) => r.groupClass.name },
    { title: "Phòng", dataIndex: "roomName", width: 96, responsive: ["sm"] },
    {
      title: "Bắt đầu",
      key: "st",
      width: 132,
      render: (_, r) => dayjs(r.startTime).format("DD/MM/YY HH:mm"),
    },
    {
      title: "Kết thúc",
      key: "en",
      width: 72,
      responsive: ["md"],
      render: (_, r) => dayjs(r.endTime).format("HH:mm"),
    },
    {
      title: "HLV",
      key: "tr",
      width: 118,
      ellipsis: true,
      responsive: ["md"],
      render: (_, r) => r.trainer?.user.fullName ?? "—",
    },
    {
      title: "Chỗ",
      key: "cap",
      width: 92,
      render: (_, r) => `${r._count?.enrollments ?? 0} / ${r.maxCapacity}`,
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 118,
      render: (s: string) => <Tag>{classScheduleStatusLabelVi(s)}</Tag>,
    },
    {
      title: "",
      key: "x",
      width: 148,
      fixed: "right",
      render: (_, r) => (
        <Space size={0} wrap>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openDetail(r.id)}>
            Chi tiết
          </Button>
          {r.status === "SCHEDULED" ? (
            <Button
              danger
              type="link"
              size="small"
              icon={<StopOutlined />}
              onClick={() => setCancelRow(r)}
            >
              Hủy
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý lịch lớp nhóm"
        description="Lọc theo khoảng thời gian, xem danh sách ghi danh từng buổi, tạo ca mới hoặc hủy lịch (có lý do). Hội viên đăng ký qua trang lịch công khai."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tạo buổi học
          </Button>
        }
      />

      <Alert
        type="info"
        showIcon
        className="mb-4"
        message="Gợi ý vận hành"
        description={
          <ul className="mb-0 list-inside list-disc text-sm">
            <li>Chọn khoảng ngày trùng với tuần/tháng cần xếp lịch; dùng nhanh &quot;7 ngày&quot; / &quot;Tháng này&quot;.</li>
            <li>Luôn gán HLV và phòng để hội viên và HLV thấy đúng trên app.</li>
            <li>Hủy buổi khi đổi phòng / đổi giờ — hội viên đã ghi danh vẫn thấy trạng thái đã hủy.</li>
          </ul>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Space wrap className="items-center">
          <Typography.Text type="secondary" className="text-sm">
            Khoảng thời gian
          </Typography.Text>
          <DatePicker.RangePicker
            value={range}
            format="DD/MM/YYYY"
            onChange={(v) => {
              if (!v?.[0] || !v[1]) return;
              setPage(1);
              setRange([v[0], v[1]]);
            }}
          />
          <Button size="small" onClick={() => setQuickRange("week")}>
            7 ngày tới
          </Button>
          <Button size="small" onClick={() => setQuickRange("month")}>
            Tháng này
          </Button>
        </Space>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <CrudToolbar
          placeholder="Tìm phòng hoặc tên môn..."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          onSearch={(v) => {
            setPage(1);
            setSearch(v);
          }}
          showAdd={false}
          extra={
            <Select
              allowClear
              placeholder="Trạng thái buổi"
              className="min-w-[160px]"
              value={status || undefined}
              onChange={(v) => {
                setPage(1);
                setStatus(v ?? "");
              }}
              options={STATUSES.filter(Boolean).map((s) => ({
                value: s,
                label: classScheduleStatusLabelVi(s),
              }))}
            />
          }
        />
      </div>

      <Space className="mb-3" wrap>
        <Tag color="blue">Tổng trong kỳ (lọc): {total} buổi</Tag>
        <Tag color="green">Trên trang này — đã lên lịch: {pageStats.scheduled}</Tag>
        <Tag>Chỗ đã ghi danh (trang): {pageStats.enrolledSeats}</Tag>
      </Space>

      <Table<ScheduleRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 980 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps || 10);
          },
        }}
      />

      <Drawer
        title="Chi tiết buổi lớp"
        width={560}
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setDetail(null);
        }}
        destroyOnClose
      >
        {detailLoading ? (
          <Typography.Text type="secondary">Đang tải...</Typography.Text>
        ) : detail ? (
          <div className="space-y-4">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Môn">{detail.groupClass.name}</Descriptions.Item>
              <Descriptions.Item label="Phòng">{detail.roomName}</Descriptions.Item>
              <Descriptions.Item label="Bắt đầu">
                {dayjs(detail.startTime).format("DD/MM/YYYY HH:mm")}
              </Descriptions.Item>
              <Descriptions.Item label="Kết thúc">
                {dayjs(detail.endTime).format("DD/MM/YYYY HH:mm")}
              </Descriptions.Item>
              <Descriptions.Item label="HLV">
                {detail.trainer?.user.fullName ?? "—"}
                {detail.trainer?.user.email ? ` (${detail.trainer.user.email})` : ""}
              </Descriptions.Item>
              <Descriptions.Item label="Sức chứa">
                {detail.minCapacity}–{detail.maxCapacity} chỗ
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag>{classScheduleStatusLabelVi(detail.status)}</Tag>
              </Descriptions.Item>
              {detail.cancelReason ? (
                <Descriptions.Item label="Lý do hủy">{detail.cancelReason}</Descriptions.Item>
              ) : null}
              <Descriptions.Item label="ID (hỗ trợ)">
                <Typography.Text copyable className="text-xs">
                  {detail.id}
                </Typography.Text>
              </Descriptions.Item>
            </Descriptions>
            <Typography.Title level={5} className="!mb-2 !mt-2">
              Danh sách ghi danh ({detail.enrollments.length})
            </Typography.Title>
            <Table
              size="small"
              rowKey="id"
              columns={enrollmentColumns}
              dataSource={detail.enrollments}
              pagination={false}
              locale={{ emptyText: "Chưa có hội viên ghi danh" }}
            />
          </div>
        ) : null}
      </Drawer>

      <Modal
        title="Tạo buổi học lớp nhóm"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={560}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ minCapacity: 1, maxCapacity: 20 }}
          onFinish={async (v: Record<string, unknown>) => {
            setSubmitting(true);
            try {
              const start = v.startTime as dayjs.Dayjs;
              const end = v.endTime as dayjs.Dayjs;
              await apiPost("/class-schedules", {
                groupClassId: v.groupClassId,
                trainerId: v.trainerId || null,
                roomName: v.roomName,
                startTime: start.toISOString(),
                endTime: end.toISOString(),
                maxCapacity: v.maxCapacity,
                minCapacity: v.minCapacity ?? 1,
              });
              message.success("Đã tạo buổi học");
              setCreateOpen(false);
              form.resetFields();
              fetchData();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <Form.Item name="groupClassId" label="Môn lớp" rules={[{ required: true }]}>
            <Select
              loading={loadingOpt}
              showSearch
              optionFilterProp="label"
              options={groupClasses.map((g) => ({ value: g.id, label: g.name }))}
            />
          </Form.Item>
          <Form.Item name="trainerId" label="HLV phụ trách (nên chọn)">
            <Select
              allowClear
              loading={loadingOpt}
              showSearch
              optionFilterProp="label"
              options={trainers.map((t) => ({ value: t.id, label: t.user.fullName }))}
            />
          </Form.Item>
          <Form.Item name="roomName" label="Phòng / khu vực" rules={[{ required: true }]}>
            <Input placeholder="VD: Room A, Studio 2" />
          </Form.Item>
          <Form.Item name="startTime" label="Bắt đầu" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="endTime" label="Kết thúc" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Space className="w-full" size="middle">
            <Form.Item name="minCapacity" label="Tối thiểu chỗ (mở lớp)" className="!mb-0 flex-1">
              <InputNumber min={1} className="!w-full" />
            </Form.Item>
            <Form.Item name="maxCapacity" label="Sức chứa tối đa" rules={[{ required: true }]} className="!mb-0 flex-1">
              <InputNumber min={1} className="!w-full" />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title="Hủy buổi lớp"
        open={!!cancelRow}
        onCancel={() => setCancelRow(null)}
        okText="Xác nhận hủy"
        okButtonProps={{ danger: true }}
        confirmLoading={submitting}
        onOk={() => cancelForm.submit()}
        destroyOnClose
      >
        <Form
          form={cancelForm}
          layout="vertical"
          onFinish={async (v: { reason?: string }) => {
            if (!cancelRow) return;
            setSubmitting(true);
            try {
              await apiPatch(`/class-schedules/${cancelRow.id}/cancel`, {
                reason: v.reason || undefined,
              });
              message.success("Đã hủy lịch");
              setCancelRow(null);
              cancelForm.resetFields();
              fetchData();
              if (detail?.id === cancelRow.id) {
                setDetailOpen(false);
                setDetail(null);
              }
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubmitting(false);
            }
          }}
        >
          {cancelRow && (
            <p className="mb-3 text-sm text-slate-600">
              <strong>{cancelRow.groupClass.name}</strong> —{" "}
              {dayjs(cancelRow.startTime).format("DD/MM/YYYY HH:mm")} — phòng {cancelRow.roomName}
            </p>
          )}
          <Form.Item name="reason" label="Lý do hủy (hiển thị nội bộ / hỗ trợ CSKH)">
            <Input.TextArea rows={3} placeholder="VD: Đổi phòng, HLV kẹt lịch, bảo trì..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
