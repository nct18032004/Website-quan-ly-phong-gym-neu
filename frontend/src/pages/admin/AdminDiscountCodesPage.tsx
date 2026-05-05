import { EditOutlined } from "@ant-design/icons";
import { App, Button, DatePicker, Form, Input, InputNumber, Modal, Switch, Table, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import type { ColumnsType } from "antd/es/table";

interface CodeRow {
  id: string;
  code: string;
  isPercent: boolean;
  value: unknown;
  usedCount: number;
  maxUses?: number | null;
  validFrom: string;
  validTo: string;
  isActive: boolean;
}

export function AdminDiscountCodesPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<CodeRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<CodeRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<CodeRow>("/discount-codes", {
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
        isPercent: editRow.isPercent,
        value: Number(editRow.value),
        validFrom: dayjs(editRow.validFrom),
        validTo: dayjs(editRow.validTo),
        maxUses: editRow.maxUses ?? undefined,
        isActive: editRow.isActive,
      });
    }
  }, [editRow, editForm]);

  const columns: ColumnsType<CodeRow> = [
    { title: "Mã", dataIndex: "code", render: (c: string) => <Tag color="blue">{c}</Tag> },
    {
      title: "Giảm",
      key: "v",
      width: 120,
      render: (_, r) =>
        r.isPercent ? `${r.value}%` : `${Number(r.value).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "Đã dùng",
      key: "u",
      responsive: ["md"],
      render: (_, r) => `${r.usedCount}${r.maxUses != null ? ` / ${r.maxUses}` : ""}`,
    },
    {
      title: "Hiệu lực",
      key: "d",
      ellipsis: true,
      render: (_, r) =>
        `${dayjs(r.validFrom).format("DD/MM/YY")} → ${dayjs(r.validTo).format("DD/MM/YY")}`,
    },
    {
      title: "TT",
      width: 72,
      render: (_, r) => (r.isActive ? <Tag color="success">Mở</Tag> : <Tag>Ẩn</Tag>),
    },
    {
      title: "",
      key: "e",
      width: 80,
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
        title="Mã giảm giá (Admin)"
        description="Tạo và chỉnh mã — không thể đổi chuỗi mã sau khi tạo."
      />
      <div className="mb-3">
        <CrudToolbar
          placeholder="Tìm mã..."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          onSearch={(v) => {
            setPage(1);
            setSearch(v);
          }}
          onAdd={() => setCreateOpen(true)}
          addLabel="Tạo mã"
        />
      </div>

      <Table<CodeRow>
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
        title="Tạo mã giảm giá"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => createForm.submit()}
        destroyOnClose
        width={520}
      >
        <Form
          form={createForm}
          layout="vertical"
          initialValues={{ isPercent: true }}
          onFinish={async (v: Record<string, unknown>) => {
            setSubmitting(true);
            try {
              await apiPost("/discount-codes", {
                code: String(v.code).trim().toUpperCase(),
                isPercent: v.isPercent,
                value: v.value,
                validFrom: (v.validFrom as dayjs.Dayjs).toISOString(),
                validTo: (v.validTo as dayjs.Dayjs).toISOString(),
                maxUses: v.maxUses != null && v.maxUses !== "" ? Number(v.maxUses) : null,
              });
              message.success("Đã tạo mã");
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
          <Form.Item name="code" label="Mã" rules={[{ required: true }]}>
            <Input placeholder="VD: SUMMER2026" />
          </Form.Item>
          <Form.Item name="isPercent" label="Kiểu giảm" valuePropName="checked">
            <Switch checkedChildren="%" unCheckedChildren="₫" />
          </Form.Item>
          <Form.Item name="value" label="Giá trị" rules={[{ required: true }]}>
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="validFrom" label="Từ ngày" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="validTo" label="Đến ngày" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="maxUses" label="Giới hạn lượt dùng (trống = không giới hạn)">
            <InputNumber min={1} className="!w-full" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Sửa mã giảm giá"
        open={!!editRow}
        onCancel={() => setEditRow(null)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => editForm.submit()}
        destroyOnClose
        width={480}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: {
            isPercent: boolean;
            value: number;
            validFrom: dayjs.Dayjs;
            validTo: dayjs.Dayjs;
            maxUses?: number;
            isActive: boolean;
          }) => {
            if (!editRow) return;
            setSubmitting(true);
            try {
              await apiPatch(`/discount-codes/${editRow.id}`, {
                isPercent: v.isPercent,
                value: v.value,
                validFrom: v.validFrom.toISOString(),
                validTo: v.validTo.toISOString(),
                maxUses: v.maxUses ?? null,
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
          {editRow && (
            <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              Mã: <Tag>{editRow.code}</Tag>
            </div>
          )}
          <Form.Item name="isPercent" label="Kiểu giảm" valuePropName="checked">
            <Switch checkedChildren="%" unCheckedChildren="₫" />
          </Form.Item>
          <Form.Item name="value" label="Giá trị" rules={[{ required: true }]}>
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="validFrom" label="Từ ngày" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="validTo" label="Đến ngày" rules={[{ required: true }]}>
            <DatePicker showTime className="!w-full" format="DD/MM/YYYY HH:mm" />
          </Form.Item>
          <Form.Item name="maxUses" label="Giới hạn lượt">
            <InputNumber min={1} className="!w-full" />
          </Form.Item>
          <Form.Item name="isActive" label="Kích hoạt" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
