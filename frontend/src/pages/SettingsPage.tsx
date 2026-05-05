import { LockOutlined } from "@ant-design/icons";
import { App, Button, Card, Form, Input, Typography } from "antd";
import { apiPost } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";

export function SettingsPage() {
  const { message } = App.useApp();
  const [form] = Form.useForm();

  return (
    <div>
      <PageHeader title="Cài đặt" description="Bảo mật tài khoản — đổi mật khẩu định kỳ." />
      <div className="mx-auto max-w-lg">
        <Card className="!rounded-2xl border-slate-100 shadow-sm">
          <Typography.Title level={5} className="!mb-4 flex items-center gap-2">
            <LockOutlined /> Đổi mật khẩu
          </Typography.Title>
          <Form
            form={form}
            layout="vertical"
            onFinish={async (v: {
              currentPassword: string;
              newPassword: string;
              confirm: string;
            }) => {
              try {
                await apiPost("/auth/change-password", {
                  currentPassword: v.currentPassword,
                  newPassword: v.newPassword,
                });
                message.success("Đổi mật khẩu thành công.");
                form.resetFields();
              } catch (e) {
                message.error(getErrorMessage(e));
              }
            }}
          >
            <Form.Item
              name="currentPassword"
              label="Mật khẩu hiện tại"
              rules={[{ required: true, message: "Bắt buộc" }]}
            >
              <Input.Password />
            </Form.Item>
            <Form.Item
              name="newPassword"
              label="Mật khẩu mới"
              rules={[{ required: true, min: 8, message: "Tối thiểu 8 ký tự" }]}
            >
              <Input.Password />
            </Form.Item>
            <Form.Item
              name="confirm"
              label="Nhập lại mật khẩu mới"
              dependencies={["newPassword"]}
              rules={[
                { required: true, message: "Bắt buộc" },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue("newPassword") === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error("Không khớp"));
                  },
                }),
              ]}
            >
              <Input.Password />
            </Form.Item>
            <Form.Item className="!mb-0">
              <Button type="primary" htmlType="submit">
                Cập nhật mật khẩu
              </Button>
            </Form.Item>
          </Form>
        </Card>
      </div>
    </div>
  );
}
