import { PlusOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, Modal, Select, Table, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGetPaginated, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { effectiveSubscriptionStatus, subscriptionStatusLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface SubRow {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  member: { id: string; user: { fullName: string } };
  package: { name: string };
}

interface MemberOpt {
  id: string;
  memberCode: string;
  user: { fullName: string };
}

interface PkgOpt {
  id: string;
  name: string;
  price: unknown;
}

const SUB_STATUSES = ["", "PENDING_PAYMENT", "ACTIVE", "EXPIRED", "CANCELLED"] as const;

export function AdminSubscriptionsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SubRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [members, setMembers] = useState<MemberOpt[]>([]);
  const [packages, setPackages] = useState<PkgOpt[]>([]);
  const [loadingOpt, setLoadingOpt] = useState(false);
  const [form] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<SubRow>("/subscriptions", {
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

  const openModal = async () => {
    setOpen(true);
    setLoadingOpt(true);
    try {
      const [m, p] = await Promise.all([
        apiGetPaginated<MemberOpt>("/members", { limit: 200 }),
        apiGetPaginated<PkgOpt>("/membership-packages", { limit: 100, activeOnly: true }),
      ]);
      setMembers(m.data);
      setPackages(p.data);
    } finally {
      setLoadingOpt(false);
    }
  };

  const columns: ColumnsType<SubRow> = [
    {
      title: "Hội viên",
      key: "m",
      ellipsis: true,
      render: (_, r) => (
        <Link className="text-violet-600 hover:underline" to={`/admin/members/${r.member.id}`}>
          {r.member.user.fullName}
        </Link>
      ),
    },
    { title: "Gói", key: "p", ellipsis: true, render: (_, r) => r.package.name },
    {
      title: "Bắt đầu",
      width: 110,
      responsive: ["md"],
      render: (_, r) => dayjs(r.startDate).format("DD/MM/YYYY"),
    },
    {
      title: "Kết thúc",
      width: 110,
      responsive: ["md"],
      render: (_, r) => dayjs(r.endDate).format("DD/MM/YYYY"),
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 140,
      render: (_, r) => <Tag>{subscriptionStatusLabelVi(effectiveSubscriptionStatus(r.status, r.endDate))}</Tag>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Đăng ký gói (Admin)"
        description="Danh sách toàn hệ thống — tạo đăng ký kèm hóa đơn chờ thanh toán."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openModal}>
            Đăng ký gói mới
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <CrudToolbar
          placeholder="Tìm tên hội viên hoặc tên gói..."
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
              className="min-w-[160px]"
              value={status || undefined}
              onChange={(v) => {
                setPage(1);
                setStatus(v ?? "");
              }}
              options={SUB_STATUSES.filter(Boolean).map((s) => ({
                value: s,
                label: subscriptionStatusLabelVi(s),
              }))}
            />
          }
        />
      </div>

      <Table<SubRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 720 }}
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
        title="Đăng ký gói"
        open={open}
        onCancel={() => setOpen(false)}
        okText="Tạo"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={520}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v: { memberId: string; packageId: string; discountCode?: string }) => {
            setSubmitting(true);
            try {
              await apiPost("/subscriptions", {
                memberId: v.memberId,
                packageId: v.packageId,
                discountCode: v.discountCode?.trim() || undefined,
              });
              message.success("Đã tạo đăng ký & hóa đơn");
              setOpen(false);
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
              placeholder="Chọn hội viên"
              options={members.map((m) => ({
                value: m.id,
                label: `${m.memberCode} — ${m.user.fullName}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="packageId" label="Gói tập" rules={[{ required: true }]}>
            <Select
              loading={loadingOpt}
              placeholder="Chọn gói"
              options={packages.map((p) => ({
                value: p.id,
                label: `${p.name} — ${Number(p.price).toLocaleString("vi-VN")} ₫`,
              }))}
            />
          </Form.Item>
          <Form.Item name="discountCode" label="Mã giảm giá">
            <Input placeholder="Tuỳ chọn" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
