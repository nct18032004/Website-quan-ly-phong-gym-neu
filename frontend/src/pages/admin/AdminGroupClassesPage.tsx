import { EditOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, InputNumber, Modal, Switch, Table, Tag } from "antd";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import type { ColumnsType } from "antd/es/table";

interface Row {
  id: string;
  name: string;
  description?: string | null;
  defaultDurationMinutes: number;
  isActive: boolean;
}

export function AdminGroupClassesPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<Row | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<Row>("/group-classes", {
        page,
        limit: pageSize,
        search: search || undefined,
        activeOnly: activeOnly || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, activeOnly]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (editRow) {
      editForm.setFieldsValue({
        name: editRow.name,
        description: editRow.description ?? "",
        defaultDurationMinutes: editRow.defaultDurationMinutes,
        isActive: editRow.isActive,
      });
    }
  }, [editRow, editForm]);

  const columns: ColumnsType<Row> = [
    { title: "Tên môn", dataIndex: "name", ellipsis: true },
    {
      title: "Phút",
      dataIndex: "defaultDurationMinutes",
      width: 88,
      responsive: ["sm"],
    },
    {
      title: "TT",
      width: 80,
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
        title="Môn lớp nhóm (Admin)"
        description="CRUD môn học — dùng khi xếp lịch lớp."
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <CrudToolbar
          placeholder="Tìm tên môn..."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          onSearch={(v) => {
            setPage(1);
            setSearch(v);
          }}
          onAdd={() => setCreateOpen(true)}
          addLabel="Thêm môn"
          extra={
            <span className="text-sm text-slate-600">
              Chỉ môn đang mở:{" "}
              <Switch
                checked={activeOnly}
                onChange={(v) => {
                  setPage(1);
                  setActiveOnly(v);
                }}
              />
            </span>
          }
        />
      </div>

      <Table<Row>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 560 }}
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
        title="Thêm môn lớp"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => createForm.submit()}
        destroyOnClose
        width={480}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={async (v: {
            name: string;
            description?: string;
            defaultDurationMinutes: number;
          }) => {
            setSubmitting(true);
            try {
              await apiPost("/group-classes", {
                name: v.name,
                description: v.description || undefined,
                defaultDurationMinutes: v.defaultDurationMinutes,
              });
              message.success("Đã tạo môn");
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
          <Form.Item name="name" label="Tên" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="defaultDurationMinutes" label="Thời lượng (phút)" rules={[{ required: true }]}>
            <InputNumber min={15} step={15} className="!w-full" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Sửa môn lớp"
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
            name: string;
            description?: string;
            defaultDurationMinutes: number;
            isActive: boolean;
          }) => {
            if (!editRow) return;
            setSubmitting(true);
            try {
              await apiPatch(`/group-classes/${editRow.id}`, v);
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
          <Form.Item name="name" label="Tên" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="defaultDurationMinutes" label="Thời lượng (phút)" rules={[{ required: true }]}>
            <InputNumber min={15} step={15} className="!w-full" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="isActive" label="Đang sử dụng" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
