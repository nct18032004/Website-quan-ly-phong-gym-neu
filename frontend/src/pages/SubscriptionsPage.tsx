import { PlusOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, Modal, Select, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGetPaginated, apiPost } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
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

export function SubscriptionsPage() {
  const { message } = App.useApp();
  const { canAccessStaff } = useAuth();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SubRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [members, setMembers] = useState<MemberOpt[]>([]);
  const [packages, setPackages] = useState<PkgOpt[]>([]);
  const [loadingOpt, setLoadingOpt] = useState(false);
  const [form] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<SubRow>("/subscriptions", { page, limit });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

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
      render: (_, r) => (
        <Link className="text-brand-600 hover:underline" to={`/members/${r.member.id}`}>
          {r.member.user.fullName}
        </Link>
      ),
    },
    { title: "Gói", key: "p", render: (_, r) => r.package.name },
    {
      title: "Bắt đầu",
      render: (_, r) => dayjs(r.startDate).format("DD/MM/YYYY"),
    },
    {
      title: "Kết thúc",
      render: (_, r) => dayjs(r.endDate).format("DD/MM/YYYY"),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      render: (_, r) => <Tag>{subscriptionStatusLabelVi(effectiveSubscriptionStatus(r.status, r.endDate))}</Tag>,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Đăng ký gói"
        description="Theo dõi các gói đang hiệu lực hoặc chờ thanh toán."
        extra={
          canAccessStaff ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={openModal}>
              Đăng ký gói mới
            </Button>
          ) : null
        }
      />
      <Table<SubRow>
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
        <Typography.Paragraph type="secondary" className="!mb-4">
          Hệ thống sẽ tạo đăng ký trạng thái chờ thanh toán và hóa đơn tương ứng.
        </Typography.Paragraph>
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
