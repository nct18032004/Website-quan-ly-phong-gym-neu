import { PlusOutlined } from "@ant-design/icons";
import { App, Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiDelete, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { articleStatusLabelVi } from "@/lib/statusLabels";

interface AnnRow {
  id: string;
  title: string;
  status: string;
  eventDate: string | null;
  trainerDisplayName: string | null;
  ctaLabel: string | null;
  package?: { name: string } | null;
}

interface Pkg {
  id: string;
  name: string;
}

export function AdminAnnouncementsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AnnRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState(false);
  const [pkgs, setPkgs] = useState<Pkg[]>([]);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<AnnRow>("/package-announcements", { page, limit: 20 });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiGetPaginated<Pkg>("/membership-packages", { page: 1, limit: 200 });
        setPkgs(res.data);
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const columns: ColumnsType<AnnRow> = [
    { title: "Tiêu đề", dataIndex: "title", key: "t" },
    {
      title: "Ngày sự kiện",
      key: "d",
      render: (_, r) => (r.eventDate ? dayjs(r.eventDate).format("DD/MM/YYYY HH:mm") : "—"),
    },
    { title: "HLV (text)", key: "tr", render: (_, r) => r.trainerDisplayName ?? "—" },
    { title: "Gói", key: "p", render: (_, r) => r.package?.name ?? "—" },
    {
      title: "TT",
      key: "s",
      render: (_, r) => (
        <Tag color={r.status === "PUBLISHED" ? "green" : "default"}>{articleStatusLabelVi(r.status)}</Tag>
      ),
    },
    {
      title: "",
      key: "a",
      render: (_, r) => (
        <Space>
          {r.status !== "PUBLISHED" && (
            <Button
              size="small"
              type="primary"
              onClick={async () => {
                try {
                  await apiPatch(`/package-announcements/${r.id}/publish`, {});
                  message.success("Đã xuất bản");
                  await load();
                } catch (e) {
                  message.error(getErrorMessage(e));
                }
              }}
            >
              Xuất bản
            </Button>
          )}
          <Button
            size="small"
            danger
            onClick={async () => {
              try {
                await apiDelete(`/package-announcements/${r.id}`);
                message.success("Đã xóa");
                await load();
              } catch (e) {
                message.error(getErrorMessage(e));
              }
            }}
          >
            Xóa
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Tin / sự kiện gói tập (công khai)"
        description="Hiển thị trên trang chủ cho hội viên — ĐK online."
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              form.resetFields();
              setOpen(true);
            }}
          >
            Tạo mới
          </Button>
        }
      />
      <Table<AnnRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page,
          pageSize: 20,
          total,
          onChange: setPage,
        }}
      />
      <Modal
        title="Tin sự kiện"
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        destroyOnClose
        width={800}
        bodyStyle={{ maxHeight: "85vh", overflowY: "auto" }}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v: Record<string, unknown>) => {
            try {
              await apiPost("/package-announcements", {
                title: v.title,
                summary: v.summary,
                body: v.body,
                trainerDisplayName: v.trainerDisplayName,
                ctaLabel: v.ctaLabel || "Đăng ký online",
                packageId: v.packageId || null,
                eventDate: v.eventDate ? (v.eventDate as dayjs.Dayjs).toISOString() : null,
                status: "DRAFT",
              });
              message.success("Đã tạo — bấm Xuất bản trên bảng");
              setOpen(false);
              await load();
            } catch (e) {
              message.error(getErrorMessage(e));
            }
          }}
        >
          <Form.Item name="title" label="Tiêu đề" rules={[{ required: true }]}>
            <Input placeholder="Khai giảng khóa…" />
          </Form.Item>
          <Form.Item name="summary" label="Tóm tắt" getValueFromEvent={(x) => x}>
            <RichTextEditor minHeight={120} placeholder="Hiển thị trên dashboard — có thể định dạng, ảnh." />
          </Form.Item>
          <Form.Item name="body" label="Nội dung chi tiết" getValueFromEvent={(x) => x}>
            <RichTextEditor minHeight={280} placeholder="Nội dung đầy đủ — chèn ảnh base64 từ thanh công cụ." />
          </Form.Item>
          <Form.Item name="trainerDisplayName" label="Tên HLV hiển thị">
            <Input placeholder="Nguyễn Văn A" />
          </Form.Item>
          <Form.Item name="eventDate" label="Thời gian sự kiện">
            <DatePicker showTime className="w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="packageId" label="Gói liên kết (CTA)">
            <Select
              allowClear
              placeholder="Chọn gói"
              options={pkgs.map((p) => ({ value: p.id, label: p.name }))}
            />
          </Form.Item>
          <Form.Item name="ctaLabel" label="Nút CTA">
            <Input placeholder="Đăng ký online" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            Lưu nháp
          </Button>
        </Form>
        <Typography.Paragraph type="secondary" className="!mt-3 !mb-0 !text-xs">
          Sau khi lưu, dùng nút Xuất bản trên bảng để hiển thị công khai.
        </Typography.Paragraph>
      </Modal>
    </div>
  );
}
