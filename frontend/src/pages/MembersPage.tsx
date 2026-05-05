import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { App, Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tag } from "antd";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGetPaginated, apiPost } from "@/api/client";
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

export function MembersPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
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
        limit,
        search: search || undefined,
        ...(userIsActive !== undefined ? { userIsActive } : {}),
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, userIsActive]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: ColumnsType<MemberRow> = [
    {
      title: "Mã HV",
      dataIndex: "memberCode",
      render: (code: string, r) => (
        <Link className="font-medium text-brand-600 hover:underline" to={`/members/${r.id}`}>
          {code}
        </Link>
      ),
    },
    { title: "Họ tên", key: "name", render: (_, r) => r.user.fullName },
    { title: "Email", key: "email", render: (_, r) => r.user.email },
    { title: "SĐT", key: "phone", render: (_, r) => r.user.phone ?? "—" },
    {
      title: "Trạng thái",
      key: "active",
      render: (_, r) =>
        r.user.isActive ? <Tag color="success">Hoạt động</Tag> : <Tag>Khóa</Tag>,
    },
    {
      title: "",
      key: "act",
      width: 100,
      render: (_, r) => (
        <Link to={`/members/${r.id}`}>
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
        title="Hội viên"
        description="Danh sách hội viên và mã thẻ — nhấn mã hoặc Chi tiết để xem hồ sơ."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Thêm hội viên
          </Button>
        }
      />

      <Space wrap className="mb-4">
        <Input
          allowClear
          placeholder="Tìm theo tên, mã thẻ, SĐT..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onPressEnter={() => {
            setPage(1);
            setSearch(searchInput.trim());
          }}
          style={{ width: 300 }}
        />
        <Select
          allowClear
          placeholder="Trạng thái TK"
          style={{ width: 160 }}
          value={userIsActive}
          onChange={(v) => {
            setPage(1);
            setUserIsActive(v);
          }}
          options={[
            { value: "true", label: "Tài khoản đang mở" },
            { value: "false", label: "Tài khoản đã khóa" },
          ]}
        />
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={() => {
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          Tìm
        </Button>
      </Space>

      <Table<MemberRow>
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
          <Form.Item
            name="email"
            label="Email đăng nhập"
            rules={[{ required: true, type: "email" }]}
          >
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
              placeholder="Chọn"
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
