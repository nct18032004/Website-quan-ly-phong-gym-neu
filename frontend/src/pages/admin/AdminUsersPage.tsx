import { EditOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, Modal, Select, Switch, Table, Tag, Typography } from "antd";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import type { UserRole } from "@/api/types";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";
import { userRoleLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
  isActive: boolean;
}

const ROLE_VALUES: UserRole[] = ["ADMIN", "STAFF", "TRAINER", "MEMBER"];
const ROLE_OPTIONS: { value: UserRole; label: string }[] = ROLE_VALUES.map((value) => ({
  value,
  label: userRoleLabelVi(value),
}));

export function AdminUsersPage() {
  const { message } = App.useApp();
  const { user: authUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<UserRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<UserRow>("/users", {
        page,
        limit: pageSize,
        search: search || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (editRow) {
      editForm.setFieldsValue({
        fullName: editRow.fullName,
        phone: editRow.phone ?? "",
        isActive: editRow.isActive,
      });
    }
  }, [editRow, editForm]);

  const editingSelf = Boolean(editRow && authUser && editRow.id === authUser.id);
  const cannotDeactivateSelf = editingSelf && editRow?.isActive === true;

  const columns: ColumnsType<UserRow> = [
    { title: "Họ tên", dataIndex: "fullName", ellipsis: true },
    { title: "Email", dataIndex: "email", ellipsis: true, responsive: ["md"] },
    {
      title: "Vai trò",
      dataIndex: "role",
      width: 110,
      render: (r: UserRole) => <Tag>{userRoleLabelVi(r)}</Tag>,
    },
    {
      title: "TT",
      dataIndex: "isActive",
      width: 88,
      render: (v: boolean) => (v ? <Tag color="success">Mở</Tag> : <Tag>Khóa</Tag>),
    },
    {
      title: "",
      key: "act",
      width: 88,
      fixed: "right",
      render: (_, r) => (
        <Button type="link" size="small" icon={<EditOutlined />} onClick={() => setEditRow(r)}>
          Sửa
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Tài khoản hệ thống"
        description="CRUD tài khoản — phân trang, tìm theo tên, email, SĐT."
      />
      <CrudToolbar
        placeholder="Tìm tên, email, SĐT..."
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        onSearch={(v) => {
          setPage(1);
          setSearch(v);
        }}
        onAdd={() => setCreateOpen(true)}
        addLabel="Tạo tài khoản"
      />

      <Table<UserRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 640 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          responsive: true,
          showTotal: (t) => `${t} bản ghi`,
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps || 10);
          },
        }}
      />

      <Modal
        title="Tạo tài khoản"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Tạo"
        confirmLoading={submitting}
        onOk={() => createForm.submit()}
        destroyOnClose
        width={480}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={async (v: Record<string, string | UserRole>) => {
            setSubmitting(true);
            try {
              await apiPost("/users", {
                email: v.email,
                password: v.password,
                fullName: v.fullName,
                phone: v.phone || undefined,
                role: v.role,
              });
              message.success("Đã tạo tài khoản");
              setCreateOpen(false);
              createForm.resetFields();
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
          <Form.Item name="role" label="Vai trò" rules={[{ required: true }]}>
            <Select options={ROLE_OPTIONS} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Sửa tài khoản"
        open={!!editRow}
        onCancel={() => setEditRow(null)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => editForm.submit()}
        destroyOnClose
        width={440}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: { fullName: string; phone?: string; isActive: boolean }) => {
            if (!editRow) return;
            if (cannotDeactivateSelf && v.isActive === false) {
              message.warning("Không thể khóa tài khoản của chính bạn.");
              return;
            }
            setSubmitting(true);
            try {
              await apiPatch(`/users/${editRow.id}`, {
                fullName: v.fullName,
                phone: v.phone || undefined,
                isActive: v.isActive,
              });
              message.success("Đã cập nhật");
              setEditRow(null);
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
          <Form.Item name="phone" label="SĐT">
            <Input />
          </Form.Item>
          <Form.Item
            name="isActive"
            label="Kích hoạt"
            valuePropName="checked"
            extra={
              cannotDeactivateSelf ? (
                <Typography.Text type="secondary" className="text-xs">
                  Bạn không thể khóa chính tài khoản đang đăng nhập. Nhờ quản trị viên khác nếu cần vô hiệu hóa.
                </Typography.Text>
              ) : null
            }
          >
            <Switch disabled={cannotDeactivateSelf} />
          </Form.Item>
          <Typography.Text type="secondary" className="text-xs">
            Email và vai trò không đổi tại đây — khóa tài khoản tương đương xóa mềm (trừ tài khoản của chính bạn).
          </Typography.Text>
        </Form>
      </Modal>
    </div>
  );
}
