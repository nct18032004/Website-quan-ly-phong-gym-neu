import { PlusOutlined } from "@ant-design/icons";
import { App, Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import type { ColumnsType } from "antd/es/table";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";
import { ptBookingStatusLabelVi, ptBookingStatusSelectOptions } from "@/lib/statusLabels";
import type { UserRole } from "@/api/types";

interface BookingRow {
  id: string;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  member: { user: { fullName: string } };
  trainer: { user: { fullName: string } };
}

interface TrainerOpt {
  id: string;
  user: { fullName: string };
  isActive: boolean;
}

interface MemberOpt {
  id: string;
  memberCode: string;
  user: { fullName: string };
  isActive: boolean;
}

interface CiPendingRow {
  id: string;
  member: { user: { fullName: string } };
  booking: { id: string; scheduledStart: string };
}

export function PtBookingsPage() {
  const { message } = App.useApp();
  const { user, canAccessStaff } = useAuth();
  const role = user?.role as UserRole | undefined;

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<BookingRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingOpt, setLoadingOpt] = useState(false);
  const [trainers, setTrainers] = useState<TrainerOpt[]>([]);
  const [members, setMembers] = useState<MemberOpt[]>([]);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);
  const [pendingCi, setPendingCi] = useState<CiPendingRow[]>([]);
  const [ciBusyId, setCiBusyId] = useState<string | null>(null);
  const [form] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<BookingRow>("/pt-bookings", {
        page,
        limit,
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      });
      setRows(res.data);
      setTotal(res.meta.total);
      if (role === "TRAINER") {
        try {
          const ci = await apiGet<CiPendingRow[]>("/pt-check-in-requests/trainer/pending");
          setPendingCi(ci);
        } catch {
          setPendingCi([]);
        }
      } else {
        setPendingCi([]);
      }
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusFilter, role]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const statusColor = (s: string) => {
    switch (s) {
      case "CONFIRMED":
      case "COMPLETED":
        return "success";
      case "PENDING":
        return "processing";
      case "REJECTED":
      case "CANCELLED":
        return "error";
      default:
        return "default";
    }
  };

  const columns: ColumnsType<BookingRow> = [
    ...(role === "MEMBER"
      ? []
      : [{ title: "Hội viên", key: "m", render: (_: unknown, r: BookingRow) => r.member.user.fullName }]),
    ...(role === "TRAINER"
      ? []
      : [{ title: "HLV", key: "t", render: (_: unknown, r: BookingRow) => r.trainer.user.fullName }]),
    {
      title: "Bắt đầu",
      key: "s",
      render: (_: unknown, r: BookingRow) => dayjs(r.scheduledStart).format("DD/MM/YYYY HH:mm"),
    },
    {
      title: "Kết thúc",
      key: "e",
      render: (_: unknown, r: BookingRow) => dayjs(r.scheduledEnd).format("HH:mm"),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      render: (s: string) => <Tag color={statusColor(s)}>{ptBookingStatusLabelVi(s)}</Tag>,
    },
    {
      title: "",
      key: "act",
      width: 150,
      fixed: "right",
      render: (_: unknown, r: BookingRow) => {
        if (role !== "TRAINER") return null;
        return (
          <Select
            size="small"
            loading={statusUpdatingId === r.id}
            value={r.status}
            options={ptBookingStatusSelectOptions()}
            onChange={async (next) => {
              setStatusUpdatingId(r.id);
              try {
                await apiPatch(`/pt-bookings/${r.id}/status`, { status: next });
                message.success("Đã cập nhật trạng thái");
                fetchData();
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setStatusUpdatingId(null);
              }
            }}
          />
        );
      },
    },
  ];

  const canCreate = role === "MEMBER" || canAccessStaff;

  const openCreate = async () => {
    setCreateOpen(true);
    setLoadingOpt(true);
    try {
      const tRes = await apiGetPaginated<TrainerOpt>("/trainers", { limit: 200, activeOnly: true });
      setTrainers(tRes.data);

      if (canAccessStaff) {
        const mRes = await apiGetPaginated<MemberOpt>("/members", { limit: 200 });
        setMembers(mRes.data);
      } else {
        setMembers([]);
      }
      form.resetFields();
    } finally {
      setLoadingOpt(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Typography.Title level={4} className="!mb-0 !mt-0">
          Đặt lịch PT
        </Typography.Title>
        <Space wrap>
          <Select
            value={statusFilter}
            onChange={(v) => {
              setPage(1);
              setStatusFilter(v);
            }}
            options={[{ value: "ALL", label: "Tất cả trạng thái" }, ...ptBookingStatusSelectOptions()]}
            style={{ width: 240 }}
          />
        </Space>
      </div>
      {canCreate && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Đặt lịch PT mới
          </Button>
        </div>
      )}

      {role === "TRAINER" && pendingCi.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-100 bg-amber-50/60 p-4">
          <Typography.Title level={5} className="!mt-0">
            Yêu cầu check-in PT chờ duyệt
          </Typography.Title>
          <Space direction="vertical" className="w-full" size={8}>
            {pendingCi.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 p-3">
                <div>
                  <div className="font-medium">{c.member.user.fullName}</div>
                  <Typography.Text type="secondary" className="text-sm">
                    {dayjs(c.booking.scheduledStart).format("DD/MM/YYYY HH:mm")}
                  </Typography.Text>
                </div>
                <Space>
                  <Button
                    size="small"
                    type="primary"
                    loading={ciBusyId === c.id}
                    onClick={async () => {
                      setCiBusyId(c.id);
                      try {
                        await apiPatch(`/pt-check-in-requests/${c.id}/review`, { approve: true });
                        message.success("Đã duyệt check-in");
                        await fetchData();
                      } catch (e) {
                        message.error(getErrorMessage(e));
                      } finally {
                        setCiBusyId(null);
                      }
                    }}
                  >
                    Duyệt
                  </Button>
                  <Button
                    size="small"
                    danger
                    loading={ciBusyId === c.id}
                    onClick={async () => {
                      setCiBusyId(c.id);
                      try {
                        await apiPatch(`/pt-check-in-requests/${c.id}/review`, { approve: false });
                        message.info("Đã từ chối");
                        await fetchData();
                      } catch (e) {
                        message.error(getErrorMessage(e));
                      } finally {
                        setCiBusyId(null);
                      }
                    }}
                  >
                    Từ chối
                  </Button>
                </Space>
              </div>
            ))}
          </Space>
        </div>
      )}

      <Table<BookingRow>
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

      <Modal
        title="Tạo lịch PT"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Tạo"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={560}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v: {
            memberId?: string;
            trainerId: string;
            scheduledStart: dayjs.Dayjs;
            scheduledEnd: dayjs.Dayjs;
            notes?: string;
          }) => {
            setSubmitting(true);
            try {
              const start = v.scheduledStart;
              const end = v.scheduledEnd;
              await apiPost("/pt-bookings", {
                memberId: canAccessStaff ? v.memberId : undefined,
                trainerId: v.trainerId,
                scheduledStart: start.toISOString(),
                scheduledEnd: end.toISOString(),
                notes: v.notes?.trim() || undefined,
              });
              message.success("Đã tạo lịch PT");
              setCreateOpen(false);
              fetchData();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubmitting(false);
            }
          }}
        >
          {canAccessStaff && (
            <Form.Item
              name="memberId"
              label="Hội viên"
              rules={[{ required: true, message: "Chọn hội viên" }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                loading={loadingOpt}
                placeholder="Chọn hội viên"
                options={members.map((m) => ({
                  value: m.id,
                  label: `${m.memberCode} — ${m.user.fullName}`,
                }))}
              />
            </Form.Item>
          )}
          <Form.Item name="trainerId" label="Huấn luyện viên" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              loading={loadingOpt}
              placeholder="Chọn HLV"
              options={trainers.map((t) => ({
                value: t.id,
                label: t.user.fullName,
              }))}
            />
          </Form.Item>
          <Space direction="vertical" size={8} className="w-full">
            <Form.Item name="scheduledStart" label="Bắt đầu" rules={[{ required: true }]}>
              <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
            </Form.Item>
            <Form.Item name="scheduledEnd" label="Kết thúc" rules={[{ required: true }]}>
              <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
            </Form.Item>
          </Space>
          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
