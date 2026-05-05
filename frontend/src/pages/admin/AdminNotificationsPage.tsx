import { SendOutlined } from "@ant-design/icons";
import { App, Alert, Button, Form, Input, List, Modal, Radio, Select, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import type { UserRole } from "@/api/types";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { notificationTypeLabelVi } from "@/lib/statusLabels";

const NOTIF_TYPES = [
  { value: "SYSTEM", label: "Hệ thống" },
  { value: "RENEWAL", label: "Gia hạn" },
  { value: "CLASS_REMINDER", label: "Nhắc lớp" },
  { value: "PT_REMINDER", label: "Nhắc PT" },
  { value: "PAYMENT", label: "Thanh toán" },
];

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "MEMBER", label: "Hội viên" },
  { value: "TRAINER", label: "Huấn luyện viên" },
  { value: "STAFF", label: "Nhân viên" },
  { value: "ADMIN", label: "Quản trị viên" },
];

type BroadcastScope = "ALL" | "ROLES" | "USERS";

interface UserOpt {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive?: boolean;
}

interface NotifRow {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export function AdminNotificationsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<NotifRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [users, setUsers] = useState<UserOpt[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [form] = Form.useForm<{
    scope: BroadcastScope;
    roles?: UserRole[];
    userIds?: string[];
    type: string;
    title: string;
    body: string;
  }>();

  const scope = Form.useWatch("scope", form);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<NotifRow>("/notifications/me", {
        page,
        limit: pageSize,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openSend = async () => {
    setOpen(true);
    setLoadingUsers(true);
    try {
      const res = await apiGetPaginated<UserOpt>("/users", { limit: 2000 });
      setUsers(res.data);
    } finally {
      setLoadingUsers(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Thông báo (Admin)"
        description="Gửi thông báo tới toàn hệ thống, theo vai trò, hoặc nhiều người — bên dưới là hộp thư của bạn."
        extra={
          <Button type="primary" icon={<SendOutlined />} onClick={openSend}>
            Gửi thông báo
          </Button>
        }
      />

      <Typography.Paragraph type="secondary" className="!mb-4">
        Danh sách hiển thị thông báo của tài khoản admin đang đăng nhập. Để xem toàn bộ thông báo đã gửi trong
        hệ thống cần mở rộng thêm API quản trị.
      </Typography.Paragraph>

      <List
        loading={loading}
        itemLayout="vertical"
        dataSource={rows}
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
        renderItem={(item) => (
          <List.Item
            key={item.id}
            actions={
              item.isRead
                ? []
                : [
                    <Button
                      key="read"
                      type="link"
                      size="small"
                      onClick={async () => {
                        try {
                          await apiPatch(`/notifications/${item.id}/read`, {});
                          fetchData();
                        } catch (e) {
                          message.error(getErrorMessage(e));
                        }
                      }}
                    >
                      Đánh dấu đã đọc
                    </Button>,
                  ]
            }
          >
            <List.Item.Meta
              title={
                <span className="flex flex-wrap items-center gap-2">
                  {item.title}
                  <Tag>{notificationTypeLabelVi(item.type)}</Tag>
                  {!item.isRead && <Tag color="processing">Mới</Tag>}
                </span>
              }
              description={
                <>
                  <Typography.Paragraph className="!mb-1 whitespace-pre-wrap">
                    {item.body}
                  </Typography.Paragraph>
                  <Typography.Text type="secondary" className="text-xs">
                    {dayjs(item.createdAt).format("DD/MM/YYYY HH:mm")}
                  </Typography.Text>
                </>
              }
            />
          </List.Item>
        )}
      />

      <Modal
        title="Gửi thông báo"
        open={open}
        onCancel={() => setOpen(false)}
        okText="Gửi"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={560}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ scope: "USERS" as BroadcastScope, type: "SYSTEM" }}
          onFinish={async (v) => {
            setSubmitting(true);
            try {
              const payload = {
                scope: v.scope,
                title: v.title,
                body: v.body,
                type: v.type,
                ...(v.scope === "ROLES" ? { roles: v.roles } : {}),
                ...(v.scope === "USERS" ? { userIds: v.userIds } : {}),
              };
              const result = await apiPost<{ sent: number }>("/notifications/admin/broadcast", payload);
              message.success(
                result.sent === 0
                  ? "Không có người nhận phù hợp (đã gửi 0 thông báo)"
                  : `Đã gửi ${result.sent} thông báo`
              );
              setOpen(false);
              form.resetFields();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <Form.Item
            name="scope"
            label="Phạm vi gửi"
            rules={[{ required: true }]}
            extra={
              scope === "ALL" ? (
                <span className="text-slate-500">
                  Chỉ gửi tới tài khoản đang hoạt động (chưa bị khóa).
                </span>
              ) : scope === "ROLES" ? (
                <span className="text-slate-500">Chỉ tài khoản đang hoạt động thuộc các vai trò đã chọn.</span>
              ) : (
                <span className="text-slate-500">Chọn một hoặc nhiều người (tối đa 500 mỗi lần).</span>
              )
            }
          >
            <Radio.Group
              className="flex flex-col gap-2"
              onChange={() => {
                form.setFieldsValue({ roles: undefined, userIds: undefined });
              }}
            >
              <Radio value="ALL">Toàn hệ thống — mọi tài khoản hoạt động</Radio>
              <Radio value="ROLES">Theo vai trò</Radio>
              <Radio value="USERS">Chọn nhiều người nhận</Radio>
            </Radio.Group>
          </Form.Item>

          {scope === "ROLES" && (
            <Form.Item
              name="roles"
              label="Vai trò nhận"
              rules={[{ required: true, message: "Chọn ít nhất một vai trò" }]}
            >
              <Select
                mode="multiple"
                allowClear
                placeholder="Chọn vai trò"
                options={ROLE_OPTIONS}
                optionFilterProp="label"
              />
            </Form.Item>
          )}

          {scope === "USERS" && (
            <Form.Item
              name="userIds"
              label="Người nhận"
              rules={[
                { required: true, message: "Chọn ít nhất một người nhận" },
                {
                  validator: (_: unknown, value: string[] | undefined) => {
                    if (value && value.length > 500) {
                      return Promise.reject(new Error("Tối đa 500 người mỗi lần gửi"));
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <Select
                mode="multiple"
                showSearch
                allowClear
                loading={loadingUsers}
                placeholder="Tìm và chọn người nhận"
                optionFilterProp="label"
                maxTagCount="responsive"
                options={users.map((u) => ({
                  value: u.id,
                  label: `${u.fullName} (${u.email}) — ${u.role}${u.isActive === false ? " [đã khóa]" : ""}`,
                }))}
              />
            </Form.Item>
          )}

          {scope === "ALL" && (
            <Alert
              type="warning"
              showIcon
              className="mb-4"
              message="Thao tác gửi hàng loạt"
              description="Thông báo sẽ được tạo cho từng tài khoản. Hãy kiểm tra nội dung trước khi gửi."
            />
          )}

          <Form.Item name="type" label="Loại" rules={[{ required: true }]}>
            <Select options={NOTIF_TYPES} />
          </Form.Item>
          <Form.Item name="title" label="Tiêu đề" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="body" label="Nội dung" rules={[{ required: true }]}>
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
