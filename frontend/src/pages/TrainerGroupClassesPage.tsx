import {
  CalendarOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  PlusOutlined,
  StopOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiPatch, apiPost } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { classScheduleStatusLabelVi, enrollmentStatusLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

type CheckInReq = {
  id: string;
  status: string;
  memberNote: string | null;
  member: { user: { fullName: string; email: string; phone?: string | null } };
  schedule: {
    startTime: string;
    roomName: string;
    groupClass: { name: string };
  };
};

type EnrollRow = {
  id: string;
  status: string;
  member: { user: { fullName: string; email: string; phone?: string | null } };
  checkInRequest: { status: string } | null;
};

type ScheduleMine = {
  id: string;
  roomName: string;
  startTime: string;
  endTime: string;
  maxCapacity: number;
  status: string;
  groupClass: { name: string };
  enrollments: EnrollRow[];
};

type CreatableGroupClass = {
  id: string;
  name: string;
  defaultDurationMinutes: number;
};

function activeEnrollmentCount(s: ScheduleMine): number {
  return s.enrollments.filter((e) => e.status === "ENROLLED" || e.status === "ATTENDED").length;
}

export function TrainerGroupClassesPage() {
  const { message } = App.useApp();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("day"),
    dayjs().add(14, "day").endOf("day"),
  ]);
  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<ScheduleMine[]>([]);
  const [pending, setPending] = useState<CheckInReq[]>([]);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [reviewApprove, setReviewApprove] = useState(true);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewSubmit, setReviewSubmit] = useState(false);

  const [creatableClasses, setCreatableClasses] = useState<CreatableGroupClass[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmit, setCreateSubmit] = useState(false);
  const [createForm] = Form.useForm();

  const [editSchedule, setEditSchedule] = useState<ScheduleMine | null>(null);
  const [editSubmit, setEditSubmit] = useState(false);
  const [editForm] = Form.useForm();

  const [cancelTarget, setCancelTarget] = useState<ScheduleMine | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelSubmit, setCancelSubmit] = useState(false);

  const loadCreatable = useCallback(async () => {
    try {
      const data = await apiGet<CreatableGroupClass[]>("/class-schedules/trainer/creatable-group-classes");
      setCreatableClasses(data);
    } catch {
      setCreatableClasses([]);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const fromISO = range[0].toISOString();
      const toISO = range[1].toISOString();
      const [sch, pend] = await Promise.all([
        apiGet<ScheduleMine[]>(`/class-schedules/trainer/mine`, { from: fromISO, to: toISO }),
        apiGet<CheckInReq[]>(`/class-check-in-requests/pending`),
      ]);
      setSchedules(sch);
      setPending(pend);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [range, message]);

  useEffect(() => {
    void loadCreatable();
  }, [loadCreatable]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    createForm.resetFields();
    const now = dayjs().add(1, "hour").minute(0).second(0);
    createForm.setFieldsValue({
      roomName: "",
      maxCapacity: 20,
      timeRange: [now, now.add(60, "minute")],
    });
    setCreateOpen(true);
    void loadCreatable();
  };

  const onGroupClassChange = (groupClassId: string) => {
    const gc = creatableClasses.find((c) => c.id === groupClassId);
    const cur = createForm.getFieldValue("timeRange") as [Dayjs, Dayjs] | undefined;
    if (gc && cur?.[0]) {
      createForm.setFieldValue("timeRange", [cur[0], cur[0].add(gc.defaultDurationMinutes, "minute")]);
    }
  };

  const pendingCols: ColumnsType<CheckInReq> = [
    {
      title: "Hội viên",
      key: "m",
      render: (_, r) => (
        <div>
          <div className="font-medium">{r.member.user.fullName}</div>
          <div className="text-xs text-slate-500">{r.member.user.email}</div>
        </div>
      ),
    },
    {
      title: "Lớp / phòng",
      key: "cl",
      render: (_, r) => (
        <div>
          <div>{r.schedule.groupClass.name}</div>
          <div className="text-xs text-slate-500">
            {dayjs(r.schedule.startTime).format("DD/MM/YYYY HH:mm")} · {r.schedule.roomName}
          </div>
        </div>
      ),
    },
    {
      title: "Ghi chú HV",
      dataIndex: "memberNote",
      render: (t: string | null) => t || "—",
    },
    {
      title: "",
      key: "a",
      width: isMobile ? 160 : 200,
      render: (_, r) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => {
              setReviewId(r.id);
              setReviewApprove(true);
              setReviewNote("");
            }}
          >
            Duyệt
          </Button>
          <Button
            danger
            size="small"
            icon={<CloseCircleOutlined />}
            onClick={() => {
              setReviewId(r.id);
              setReviewApprove(false);
              setReviewNote("");
            }}
          >
            Từ chối
          </Button>
        </Space>
      ),
    },
  ];

  const canManageSchedule = (s: ScheduleMine) => s.status === "SCHEDULED";

  return (
    <div>
      <PageHeader
        title="Lớp nhóm & check-in"
        description="Tạo và cập nhật buổi lớp thuộc các gói có lớp nhóm mà admin đã gán bạn; xem học viên đăng ký và duyệt check-in."
      />

      <Alert
        type="info"
        showIcon
        className="!mb-4 !rounded-xl"
        message="Phạm vi lịch theo gói được phân công"
        description={
          <span>
            Bạn chỉ thêm/sửa buổi cho các <strong>môn lớp</strong> nằm trong gói có quyền lớp nhóm mà bạn được gán (
            <Link to="/trainer/packages" className="text-brand-600">
              Gói được phân công
            </Link>
            ). Admin vẫn quản lý danh mục môn và gán môn vào từng gói.
          </span>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Typography.Text className="text-slate-600">Khoảng lịch:</Typography.Text>
        <DatePicker.RangePicker
          style={isMobile ? { width: "100%" } : undefined}
          value={range}
          onChange={(v) => {
            if (!v?.[0] || !v[1]) return;
            setRange([v[0], v[1]]);
          }}
          format="DD/MM/YYYY"
        />
        <Button onClick={() => void load()} loading={loading}>
          Làm mới
        </Button>
        <Tooltip
          title={
            creatableClasses.length === 0
              ? "Chưa có gói có lớp nhóm được gán cho bạn — liên hệ admin."
              : undefined
          }
        >
          <span>
            <Button type="primary" icon={<PlusOutlined />} disabled={creatableClasses.length === 0} onClick={openCreate}>
              Tạo buổi lớp nhóm
            </Button>
          </span>
        </Tooltip>
      </div>

      <Card
        className="!mb-6 !rounded-2xl !border-amber-100 !bg-amber-50/40"
        title={
          <span>
            <UserOutlined className="mr-2 text-amber-600" />
            Check-in chờ duyệt ({pending.length})
          </span>
        }
      >
        {pending.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có yêu cầu chờ xử lý" />
        ) : (
          <Table<CheckInReq>
            rowKey="id"
            size="small"
            pagination={false}
            columns={pendingCols}
            dataSource={pending}
            scroll={{ x: 760 }}
          />
        )}
      </Card>

      <Typography.Title level={5} className="!mb-3 !flex !items-center !gap-2">
        <TeamOutlined className="text-emerald-600" />
        Lịch dạy & học viên đăng ký
      </Typography.Title>

      {schedules.length === 0 && !loading ? (
        <Empty description="Không có buổi lớp trong khoảng thời gian này" />
      ) : (
        <div className="space-y-4">
          {schedules.map((s) => (
            <Card
              key={s.id}
              className="!rounded-2xl !border-slate-200/90"
              title={
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{s.groupClass.name}</span>
                  <Tag>{classScheduleStatusLabelVi(s.status)}</Tag>
                  <Tag className="!border-slate-200">
                    Đã đăng ký: {activeEnrollmentCount(s)} / {s.maxCapacity}
                  </Tag>
                </div>
              }
              extra={
                <div className="flex max-w-full flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-3">
                  <span className="whitespace-nowrap text-sm text-slate-500">
                    <CalendarOutlined className="mr-1 opacity-70" />
                    {dayjs(s.startTime).format("DD/MM/YYYY HH:mm")} – {dayjs(s.endTime).format("HH:mm")} ·{" "}
                    {s.roomName}
                  </span>
                  {canManageSchedule(s) ? (
                    <Space size="small" wrap className="justify-end">
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => {
                          setEditSchedule(s);
                          editForm.setFieldsValue({
                            roomName: s.roomName,
                            maxCapacity: s.maxCapacity,
                            timeRange: [dayjs(s.startTime), dayjs(s.endTime)],
                          });
                        }}
                      >
                        Sửa lịch
                      </Button>
                      <Button
                        size="small"
                        danger
                        icon={<StopOutlined />}
                        onClick={() => {
                          setCancelTarget(s);
                          setCancelReason("");
                        }}
                      >
                        Hủy buổi
                      </Button>
                    </Space>
                  ) : null}
                </div>
              }
            >
              <Table<EnrollRow>
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={s.enrollments}
                scroll={{ x: 680 }}
                columns={[
                  {
                    title: "Học viên",
                    render: (_, r) => (
                      <div>
                        <div className="font-medium">{r.member.user.fullName}</div>
                        <div className="text-xs text-slate-500">{r.member.user.email}</div>
                      </div>
                    ),
                  },
                  {
                    title: "Đăng ký / điểm danh",
                    width: 200,
                    render: (_, r) => {
                      if (r.status === "ATTENDED") return <Tag color="success">Đã tham gia (điểm danh)</Tag>;
                      if (r.status === "ENROLLED") {
                        const ci = r.checkInRequest?.status;
                        if (ci === "PENDING") return <Tag color="processing">Chờ duyệt check-in</Tag>;
                        if (ci === "REJECTED") return <Tag color="error">Check-in bị từ chối</Tag>;
                        return <Tag>Đã đăng ký</Tag>;
                      }
                      return <Tag>{enrollmentStatusLabelVi(r.status)}</Tag>;
                    },
                  },
                ]}
              />
            </Card>
          ))}
        </div>
      )}

      <Modal
        title="Tạo buổi lớp nhóm"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Tạo lịch"
        confirmLoading={createSubmit}
        destroyOnClose
        onOk={() => createForm.submit()}
      >
        <Typography.Paragraph type="secondary" className="!text-sm">
          Buổi học sẽ gắn với tài khoản HLV của bạn. Hội viên có gói phù hợp sẽ thấy và đăng ký trên hệ thống.
        </Typography.Paragraph>
        <Form
          form={createForm}
          layout="vertical"
          onFinish={async (v: Record<string, unknown>) => {
            const gcId = String(v.groupClassId ?? "");
            const tr = v.timeRange as [Dayjs, Dayjs] | undefined;
            if (!tr?.[0] || !tr[1]) {
              message.warning("Chọn thời gian bắt đầu và kết thúc");
              return;
            }
            setCreateSubmit(true);
            try {
              await apiPost("/class-schedules", {
                groupClassId: gcId,
                roomName: String(v.roomName ?? "").trim(),
                startTime: tr[0].toISOString(),
                endTime: tr[1].toISOString(),
                maxCapacity: Number(v.maxCapacity),
              });
              message.success("Đã tạo buổi lớp");
              setCreateOpen(false);
              await load();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setCreateSubmit(false);
            }
          }}
        >
          <Form.Item name="groupClassId" label="Môn lớp" rules={[{ required: true, message: "Chọn môn" }]}>
            <Select
              placeholder="Chọn môn trong phạm vi gói được gán"
              options={creatableClasses.map((c) => ({ value: c.id, label: c.name }))}
              onChange={onGroupClassChange}
              showSearch
              optionFilterProp="label"
            />
          </Form.Item>
          <Form.Item name="roomName" label="Phòng" rules={[{ required: true, message: "Nhập phòng" }]}>
            <Input placeholder="VD: Studio A" />
          </Form.Item>
          <Form.Item name="timeRange" label="Bắt đầu — kết thúc" rules={[{ required: true }]}>
            <DatePicker.RangePicker showTime format="DD/MM/YYYY HH:mm" className="!w-full" />
          </Form.Item>
          <Form.Item name="maxCapacity" label="Sức chứa tối đa" rules={[{ required: true }]}>
            <InputNumber min={1} max={500} className="!w-full" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Cập nhật buổi lớp"
        open={!!editSchedule}
        onCancel={() => setEditSchedule(null)}
        okText="Lưu"
        confirmLoading={editSubmit}
        destroyOnClose
        onOk={() => editForm.submit()}
      >
        {editSchedule && activeEnrollmentCount(editSchedule) > 0 ? (
          <Alert
            type="warning"
            showIcon
            className="!mb-3"
            message="Đã có học viên đăng ký — nên tránh đổi giờ đột ngột; thông báo lớp nếu thay đổi lớn."
          />
        ) : null}
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: Record<string, unknown>) => {
            if (!editSchedule) return;
            const tr = v.timeRange as [Dayjs, Dayjs] | undefined;
            if (!tr?.[0] || !tr[1]) {
              message.warning("Chọn thời gian");
              return;
            }
            setEditSubmit(true);
            try {
              await apiPatch(`/class-schedules/${editSchedule.id}`, {
                roomName: String(v.roomName ?? "").trim(),
                startTime: tr[0].toISOString(),
                endTime: tr[1].toISOString(),
                maxCapacity: Number(v.maxCapacity),
              });
              message.success("Đã cập nhật lịch");
              setEditSchedule(null);
              await load();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setEditSubmit(false);
            }
          }}
        >
          <Typography.Text type="secondary" className="mb-2 block text-sm">
            Môn: <strong>{editSchedule?.groupClass.name}</strong>
          </Typography.Text>
          <Form.Item name="roomName" label="Phòng" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="timeRange" label="Bắt đầu — kết thúc" rules={[{ required: true }]}>
            <DatePicker.RangePicker showTime format="DD/MM/YYYY HH:mm" className="!w-full" />
          </Form.Item>
          <Form.Item name="maxCapacity" label="Sức chứa tối đa" rules={[{ required: true }]}>
            <InputNumber min={1} max={500} className="!w-full" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Hủy buổi lớp"
        open={!!cancelTarget}
        onCancel={() => setCancelTarget(null)}
        okText="Xác nhận hủy"
        okButtonProps={{ danger: true }}
        confirmLoading={cancelSubmit}
        onOk={async () => {
          if (!cancelTarget) return;
          setCancelSubmit(true);
          try {
            await apiPatch(`/class-schedules/${cancelTarget.id}/cancel`, {
              reason: cancelReason.trim() || undefined,
            });
            message.success("Đã hủy buổi lớp");
            setCancelTarget(null);
            await load();
          } catch (e) {
            message.error(getErrorMessage(e));
          } finally {
            setCancelSubmit(false);
          }
        }}
      >
        <Typography.Paragraph type="secondary" className="!text-sm">
          {cancelTarget ? (
            <>
              Hủy buổi <strong>{cancelTarget.groupClass.name}</strong> —{" "}
              {dayjs(cancelTarget.startTime).format("DD/MM/YYYY HH:mm")}.
            </>
          ) : null}
        </Typography.Paragraph>
        <Typography.Text className="mb-1 block text-sm">Lý do (tuỳ chọn, hiển thị nội bộ)</Typography.Text>
        <Input.TextArea
          rows={2}
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="VD: Huỷ do không đủ HLV thay…"
          maxLength={500}
        />
      </Modal>

      <Modal
        title={reviewApprove ? "Duyệt check-in lớp nhóm" : "Từ chối check-in"}
        open={!!reviewId}
        onCancel={() => setReviewId(null)}
        okText={reviewApprove ? "Duyệt" : "Từ chối"}
        okButtonProps={{ danger: !reviewApprove }}
        confirmLoading={reviewSubmit}
        onOk={async () => {
          if (!reviewId) return;
          setReviewSubmit(true);
          try {
            await apiPatch(`/class-check-in-requests/${reviewId}/review`, {
              approve: reviewApprove,
              note: reviewNote.trim() || undefined,
            });
            message.success(reviewApprove ? "Đã duyệt check-in" : "Đã từ chối");
            setReviewId(null);
            await load();
          } catch (e) {
            message.error(getErrorMessage(e));
          } finally {
            setReviewSubmit(false);
          }
        }}
      >
        <Typography.Paragraph type="secondary" className="!text-sm">
          {reviewApprove
            ? "Hội viên được ghi nhận đã tham gia buổi lớp (điểm danh)."
            : "Hội viên không được ghi nhận tham gia; có thể gửi lại yêu cầu nếu còn trong ngày."}
        </Typography.Paragraph>
        <Typography.Text className="mb-1 block text-sm">Ghi chú (tuỳ chọn)</Typography.Text>
        <Input.TextArea
          rows={2}
          value={reviewNote}
          onChange={(e) => setReviewNote(e.target.value)}
          placeholder="VD: Đúng giờ / muộn 10 phút…"
          maxLength={500}
          showCount
        />
      </Modal>
    </div>
  );
}
