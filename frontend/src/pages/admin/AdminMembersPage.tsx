import { App, Button, DatePicker, Form, Input, Modal, Select, Table, Tag } from "antd";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGetPaginated, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import type { ColumnsType } from "antd/es/table";

interface MemberRow {
  id: string;
  memberCode: string;
  user: {
    fullName: string;
    email: string;
    phone?: string | null;
    isActive: boolean;
  };
}

const BASE = "/admin/members";

export function AdminMembersPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [userIsActive, setUserIsActive] = useState<string | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<MemberRow>("/members", {
        page,
        limit: pageSize,
        search: search || undefined,
        ...(userIsActive !== undefined ? { userIsActive } : {}),
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, userIsActive]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: ColumnsType<MemberRow> = [
    {
      title: "Mã HV",
      dataIndex: "memberCode",
      render: (code: string, r) => (
        <Link className="font-medium text-brand-600 hover:underline" to={`${BASE}/${r.id}`}>
          {code}
        </Link>
      ),
    },
    { title: "Họ tên", ellipsis: true, render: (_, r) => r.user.fullName },
    { title: "Email", ellipsis: true, responsive: ["md"], render: (_, r) => r.user.email },
    { title: "SĐT", responsive: ["lg"], render: (_, r) => r.user.phone ?? "—" },
    {
      title: "TT",
      width: 96,
      render: (_, r) =>
        r.user.isActive ? <Tag color="success">Hoạt động</Tag> : <Tag>Khóa</Tag>,
    },
    {
      title: "",
      key: "act",
      width: 96,
      fixed: "right",
      render: (_, r) => (
        <Link to={`${BASE}/${r.id}`}>
          <Button type="link" size="small">
            Chi tiết
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Hội viên (Admin)"
        description="CRUD hội viên — tìm kiếm, phân trang, xem chi tiết & đăng ký gói."
      />
      <CrudToolbar
        placeholder="Tìm theo tên, mã thẻ, SĐT..."
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        onSearch={(v) => {
          setPage(1);
          setSearch(v);
        }}
        onAdd={() => setOpen(true)}
        addLabel="Thêm hội viên"
        extra={
          <Select
            allowClear
            placeholder="Trạng thái TK"
            className="min-w-[168px]"
            size="large"
            value={userIsActive}
            onChange={(v) => {
              setPage(1);
              setUserIsActive(v);
            }}
            options={[
              { value: "true", label: "TK đang mở" },
              { value: "false", label: "TK đã khóa" },
            ]}
          />
        }
      />

      <Table<MemberRow>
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
          showTotal: (t) => `${t} bản ghi`,
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps || 10);
          },
        }}
      />

      <Modal
        title="Thêm hội viên"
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
          onFinish={async (v: Record<string, unknown>) => {
            setSubmitting(true);
            try {
              const dob = v.dateOfBirth as { format?: (s: string) => string } | undefined;
              await apiPost("/members", {
                email: v.email,
                password: v.password,
                fullName: v.fullName,
                phone: v.phone || undefined,
                idCard: v.idCard || undefined,
                gender: v.gender || undefined,
                address: v.address || undefined,
                dateOfBirth: dob?.format ? dob.format("YYYY-MM-DD") : undefined,
              });
              message.success("Đã tạo hội viên");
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
          <Form.Item name="fullName" label="Họ tên" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, min: 6 }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="phone" label="SĐT">
            <Input />
          </Form.Item>
          <Form.Item name="idCard" label="CCCD">
            <Input />
          </Form.Item>
          <Form.Item name="gender" label="Giới tính">
            <Select
              allowClear
              options={[
                { value: "MALE", label: "Nam" },
                { value: "FEMALE", label: "Nữ" },
                { value: "OTHER", label: "Khác" },
              ]}
            />
          </Form.Item>
          <Form.Item name="dateOfBirth" label="Ngày sinh">
            <DatePicker className="!w-full" format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="address" label="Địa chỉ">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
