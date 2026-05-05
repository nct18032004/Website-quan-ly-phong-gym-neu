import { SendOutlined } from "@ant-design/icons";
import { App, Button, Card, Form, Input, List, Typography, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { api, apiPost } from "@/api/client";
import type { ApiPaginated } from "@/api/types";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";
import { notificationTypeLabelVi } from "@/lib/statusLabels";

interface NotifRow {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsPage() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [bcForm] = Form.useForm();
  const [bcLoading, setBcLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<NotifRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<ApiPaginated<NotifRow>>("/notifications/me", {
        params: { page, limit },
      });
      setRows(data.data);
      setTotal(data.meta.total);
    } catch (e) {
      console.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div>
      <Typography.Title level={4} className="!mb-4 !mt-0">
        Thông báo
      </Typography.Title>

      {user?.role === "TRAINER" ? (
        <Card
          className="mb-6 !rounded-2xl border-emerald-100 bg-emerald-50/40"
          title="Gửi cho học viên đã duyệt"
          size="small"
        >
          <Typography.Paragraph type="secondary" className="!text-sm">
            Chỉ gửi tới hội viên có trạng thái <Tag color="success">đã chấp nhận</Tag> trong mục Duyệt học viên.
          </Typography.Paragraph>
          <Form
            form={bcForm}
            layout="vertical"
            className="max-w-xl"
            onFinish={async (v: { title: string; body: string }) => {
              setBcLoading(true);
              try {
                const res = await apiPost<{ sent: number }>("/notifications/trainer/broadcast", {
                  title: v.title.trim(),
                  body: v.body.trim(),
                });
                message.success(`Đã gửi ${res.sent} thông báo`);
                bcForm.resetFields();
                fetchData();
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setBcLoading(false);
              }
            }}
          >
            <Form.Item name="title" label="Tiêu đề" rules={[{ required: true }]}>
              <Input maxLength={200} showCount />
            </Form.Item>
            <Form.Item name="body" label="Nội dung" rules={[{ required: true }]}>
              <Input.TextArea rows={4} maxLength={8000} showCount />
            </Form.Item>
            <Button type="primary" htmlType="submit" icon={<SendOutlined />} loading={bcLoading}>
              Gửi
            </Button>
          </Form>
        </Card>
      ) : null}

      <List
        loading={loading}
        itemLayout="vertical"
        dataSource={rows}
        pagination={{
          current: page,
          pageSize: limit,
          total,
          onChange: (p) => setPage(p),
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
                          await api.patch(`/notifications/${item.id}/read`);
                          fetchData();
                        } catch (e) {
                          console.error(getErrorMessage(e));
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
    </div>
  );
}
