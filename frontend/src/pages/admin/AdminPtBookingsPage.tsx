import { EditOutlined, PlusOutlined } from "@ant-design/icons";
import { App, Button, DatePicker, Form, Input, Modal, Select, Table, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { ptBookingStatusLabelVi, ptBookingStatusSelectOptions } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface BookingRow {
  id: string;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  member: { user: { fullName: string } };
  trainer: { user: { fullName: string } };
}

interface MemberOpt {
  id: string;
  memberCode: string;
  user: { fullName: string };
}

interface TrainerOpt {
  id: string;
  user: { fullName: string };
}

export function AdminPtBookingsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<BookingRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [statusRow, setStatusRow] = useState<BookingRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingOpt, setLoadingOpt] = useState(false);
  const [members, setMembers] = useState<MemberOpt[]>([]);
  const [trainers, setTrainers] = useState<TrainerOpt[]>([]);
  const [form] = Form.useForm();
  const [statusForm] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<BookingRow>("/pt-bookings", {
        page,
        limit: pageSize,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (statusRow) statusForm.setFieldsValue({ status: statusRow.status });
  }, [statusRow, statusForm]);

  const openCreate = async () => {
    setCreateOpen(true);
    setLoadingOpt(true);
    try {
      const [m, t] = await Promise.all([
        apiGetPaginated<MemberOpt>("/members", { limit: 300 }),
        apiGetPaginated<TrainerOpt>("/trainers", { limit: 200, activeOnly: true }),
      ]);
      setMembers(m.data);
      setTrainers(t.data);
    } finally {
      setLoadingOpt(false);
    }
  };

  const columns: ColumnsType<BookingRow> = [
    { title: "Hội viên", key: "m", ellipsis: true, render: (_, r) => r.member.user.fullName },
    { title: "HLV", key: "t", ellipsis: true, responsive: ["md"], render: (_, r) => r.trainer.user.fullName },
    {
      title: "Bắt đầu",
      key: "s",
      width: 130,
      render: (_, r) => dayjs(r.scheduledStart).format("DD/MM/YY HH:mm"),
    },
    {
      title: "Kết thúc",
      key: "e",
      width: 80,
      responsive: ["sm"],
      render: (_, r) => dayjs(r.scheduledEnd).format("HH:mm"),
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 120,
      render: (s: string) => <Tag>{ptBookingStatusLabelVi(s)}</Tag>,
    },
    {
      title: "",
      key: "st",
      width: 88,
      fixed: "right",
      render: (_, r) => (
        <Button type="link" size="small" icon={<EditOutlined />} onClick={() => setStatusRow(r)}>
          TT
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Đặt lịch PT (Admin)"
        description="Lọc theo trạng thái — tạo lịch hoặc đổi trạng thái buổi tập."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tạo lịch PT
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <CrudToolbar
          placeholder="Tìm tên HV hoặc HLV..."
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
              placeholder="Trạng thái"
              className="min-w-[140px]"
              value={status || undefined}
              onChange={(v) => {
                setPage(1);
                setStatus(v ?? "");
              }}
              options={ptBookingStatusSelectOptions()}
            />
          }
        />
      </div>

      <Table<BookingRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 800 }}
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

      <Modal
        title="Tạo lịch PT"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={520}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v: Record<string, unknown>) => {
            setSubmitting(true);
            try {
              const start = v.scheduledStart as dayjs.Dayjs;
              const end = v.scheduledEnd as dayjs.Dayjs;
              await apiPost("/pt-bookings", {
                memberId: v.memberId,
                trainerId: v.trainerId,
                scheduledStart: start.toISOString(),
                scheduledEnd: end.toISOString(),
                notes: v.notes || undefined,
              });
              message.success("Đã tạo lịch PT");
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
          <Form.Item name="memberId" label="Hội viên" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              loading={loadingOpt}
              options={members.map((m) => ({
                value: m.id,
                label: `${m.memberCode} — ${m.user.fullName}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="trainerId" label="Huấn luyện viên" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              loading={loadingOpt}
              options={trainers.map((t) => ({ value: t.id, label: t.user.fullName }))}
            />
          </Form.Item>
          <Form.Item name="scheduledStart" label="Bắt đầu" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="scheduledEnd" label="Kết thúc" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="notes" label="Ghi chú">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Đổi trạng thái đặt lịch"
        open={!!statusRow}
        onCancel={() => setStatusRow(null)}
        okText="Cập nhật"
        confirmLoading={submitting}
        onOk={() => statusForm.submit()}
        destroyOnClose
      >
        <Form
          form={statusForm}
          layout="vertical"
          onFinish={async (v: { status: string }) => {
            if (!statusRow) return;
            setSubmitting(true);
            try {
              await apiPatch(`/pt-bookings/${statusRow.id}/status`, { status: v.status });
              message.success("Đã cập nhật");
              setStatusRow(null);
              fetchData();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <Form.Item name="status" label="Trạng thái" rules={[{ required: true }]}>
            <Select options={ptBookingStatusSelectOptions()} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
