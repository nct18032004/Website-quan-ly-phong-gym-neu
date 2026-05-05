import { EditOutlined, TeamOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, Tag } from "antd";
import { useCallback, useEffect, useState } from "react";
import { apiDelete, apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import type { MembershipPackageDetail } from "@/components/packages/packageDetailTypes";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import type { ColumnsType } from "antd/es/table";

interface PackageRow {
  id: string;
  name: string;
  slug: string;
  packageType: string;
  durationDays: number;
  price: unknown;
  ptSessionsIncluded: number;
  includesGroupClasses: boolean;
  isActive: boolean;
}

interface PtAssignRow {
  id: string;
  trainer: {
    id: string;
    user: { fullName: string; email: string };
  };
}

interface TrainerOpt {
  id: string;
  user: { fullName: string; email: string };
}

const PKG_TYPES = [
  { value: "DAY_PASS", label: "Day pass" },
  { value: "MONTHLY", label: "Tháng" },
  { value: "QUARTERLY", label: "3 tháng" },
  { value: "SEMI_ANNUAL", label: "6 tháng" },
  { value: "ANNUAL", label: "Năm" },
  { value: "PT_PACKAGE", label: "Gói PT" },
  { value: "GROUP_CLASS_PACKAGE", label: "Lớp nhóm" },
  { value: "CUSTOM", label: "Tuỳ chỉnh" },
];

export function AdminPackagesPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PackageRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editRow, setEditRow] = useState<PackageRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const [ptOpen, setPtOpen] = useState(false);
  const [ptPkg, setPtPkg] = useState<PackageRow | null>(null);
  const [ptRows, setPtRows] = useState<PtAssignRow[]>([]);
  const [ptLoading, setPtLoading] = useState(false);
  const [trainerOpts, setTrainerOpts] = useState<TrainerOpt[]>([]);
  const [addTrainerId, setAddTrainerId] = useState<string | undefined>(undefined);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<PackageRow>("/membership-packages", {
        page,
        limit: pageSize,
        activeOnly: activeOnly || undefined,
        search: search || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, activeOnly, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!editRow) {
      editForm.resetFields();
      return;
    }
    editForm.resetFields();
    let cancelled = false;
    (async () => {
      try {
        const full = await apiGet<MembershipPackageDetail>(`/membership-packages/${editRow.id}`);
        if (cancelled) return;
        editForm.setFieldsValue({
          name: full.name,
          durationDays: full.durationDays,
          price: Number(full.price),
          ptSessionsIncluded: full.ptSessionsIncluded,
          includesGroupClasses: full.includesGroupClasses,
          isActive: full.isActive,
          description: full.description ?? "",
          ptProgramDescription: full.ptProgramDescription ?? "",
        });
      } catch (e) {
        if (!cancelled) {
          message.error(getErrorMessage(e));
          setEditRow(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editRow?.id, editForm, message]);

  const openPackageTrainers = useCallback(
    async (pkg: PackageRow) => {
      setPtPkg(pkg);
      setPtOpen(true);
      setPtLoading(true);
      setAddTrainerId(undefined);
      try {
        const [assigns, tRes] = await Promise.all([
          apiGet<PtAssignRow[]>(`/package-trainer-assignments/by-package/${pkg.id}`),
          apiGetPaginated<TrainerOpt>("/trainers", { page: 1, limit: 200 }),
        ]);
        setPtRows(assigns);
        setTrainerOpts(tRes.data.filter((t) => t.user));
      } catch (e) {
        message.error(getErrorMessage(e));
        setPtRows([]);
      } finally {
        setPtLoading(false);
      }
    },
    [message]
  );

  const columns: ColumnsType<PackageRow> = [
    { title: "Tên", dataIndex: "name", ellipsis: true },
    { title: "Loại", dataIndex: "packageType", width: 120, responsive: ["md"] },
    { title: "Ngày", dataIndex: "durationDays", width: 80 },
    {
      title: "Giá",
      render: (_, r) => `${Number(r.price).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "Bán",
      width: 88,
      render: (_, r) => (r.isActive ? <Tag color="success">Có</Tag> : <Tag>Không</Tag>),
    },
    {
      title: "",
      key: "e",
      width: 200,
      fixed: "right",
      render: (_, r) => (
        <Space wrap size={0}>
          <Button type="link" size="small" icon={<TeamOutlined />} onClick={() => void openPackageTrainers(r)}>
            HLV
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => setEditRow(r)}>
            Sửa
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Gói tập (Admin)"
        description="Tạo / sửa gói — tìm theo tên hoặc slug."
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <CrudToolbar
          placeholder="Tìm tên hoặc slug..."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          onSearch={(v) => {
            setPage(1);
            setSearch(v);
          }}
          onAdd={() => setCreateOpen(true)}
          addLabel="Tạo gói"
          extra={
            <span className="text-sm text-slate-600">
              Chỉ gói đang bán:{" "}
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

      <Table<PackageRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 700 }}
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
        title="Tạo gói tập"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => createForm.submit()}
        destroyOnClose
        width={760}
        bodyStyle={{ maxHeight: "85vh", overflowY: "auto" }}
      >
        <Form
          form={createForm}
          layout="vertical"
          initialValues={{ ptSessionsIncluded: 0, includesGroupClasses: false }}
          onFinish={async (v: Record<string, unknown>) => {
            setSubmitting(true);
            try {
              const slug =
                String(v.slug || "")
                  .trim()
                  .toLowerCase()
                  .replace(/\s+/g, "-") || `goi-${Date.now()}`;
              await apiPost("/membership-packages", {
                name: v.name,
                slug,
                description: v.description || undefined,
                ptProgramDescription: String(v.ptProgramDescription ?? "").trim() || undefined,
                packageType: v.packageType,
                durationDays: v.durationDays,
                price: v.price,
                ptSessionsIncluded: v.ptSessionsIncluded ?? 0,
                includesGroupClasses: !!v.includesGroupClasses,
              });
              message.success("Đã tạo gói");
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
          <Form.Item name="name" label="Tên gói" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="slug" label="Slug (tuỳ chọn)">
            <Input />
          </Form.Item>
          <Form.Item name="packageType" label="Loại" rules={[{ required: true }]}>
            <Select options={PKG_TYPES} />
          </Form.Item>
          <Form.Item name="durationDays" label="Thời hạn (ngày)" rules={[{ required: true }]}>
            <InputNumber min={1} className="!w-full" />
          </Form.Item>
          <Form.Item name="price" label="Giá (₫)" rules={[{ required: true }]}>
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="ptSessionsIncluded" label="Buổi PT kèm">
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="includesGroupClasses" label="Lớp nhóm" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="description" label="Mô tả tổng quan (cổng hội viên)" getValueFromEvent={(x) => x}>
            <RichTextEditor minHeight={160} placeholder="Giới thiệu gói — có thể chèn ảnh base64." />
          </Form.Item>
          <Form.Item
            name="ptProgramDescription"
            label="Mô tả chương trình PT"
            tooltip="Hiển thị khi gói có buổi PT — trang chi tiết gói."
            getValueFromEvent={(x) => x}
          >
            <RichTextEditor minHeight={220} placeholder="Nội dung PT, phân bổ buổi, lưu ý…" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Sửa gói tập"
        open={!!editRow}
        onCancel={() => setEditRow(null)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => editForm.submit()}
        destroyOnClose
        width={760}
        bodyStyle={{ maxHeight: "85vh", overflowY: "auto" }}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: {
            name: string;
            durationDays: number;
            price: number;
            ptSessionsIncluded: number;
            includesGroupClasses: boolean;
            isActive: boolean;
            description?: string;
            ptProgramDescription?: string;
          }) => {
            if (!editRow) return;
            setSubmitting(true);
            try {
              await apiPatch(`/membership-packages/${editRow.id}`, {
                ...v,
                description: v.description?.trim() || null,
                ptProgramDescription: v.ptProgramDescription?.trim() || null,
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
          <Form.Item name="name" label="Tên gói" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="durationDays" label="Thời hạn (ngày)" rules={[{ required: true }]}>
            <InputNumber min={1} className="!w-full" />
          </Form.Item>
          <Form.Item name="price" label="Giá (₫)" rules={[{ required: true }]}>
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="ptSessionsIncluded" label="Buổi PT kèm">
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="includesGroupClasses" label="Lớp nhóm" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="isActive" label="Đang bán" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="description" label="Mô tả tổng quan (cổng hội viên)" getValueFromEvent={(x) => x}>
            <RichTextEditor minHeight={160} />
          </Form.Item>
          <Form.Item
            name="ptProgramDescription"
            label="Mô tả chương trình PT"
            tooltip="Hiển thị khi gói có buổi PT."
            getValueFromEvent={(x) => x}
          >
            <RichTextEditor minHeight={220} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={ptPkg ? `HLV phụ trách — ${ptPkg.name}` : "HLV phụ trách"}
        open={ptOpen}
        onCancel={() => {
          setPtOpen(false);
          setPtPkg(null);
        }}
        footer={null}
        width={640}
        destroyOnClose
      >
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Select
            showSearch
            placeholder="Chọn HLV"
            className="min-w-[220px]"
            optionFilterProp="label"
            value={addTrainerId}
            onChange={setAddTrainerId}
            options={trainerOpts
              .filter((t) => !ptRows.some((p) => p.trainer.id === t.id))
              .map((t) => ({
                value: t.id,
                label: `${t.user.fullName} (${t.user.email})`,
              }))}
          />
          <Button
            type="primary"
            disabled={!ptPkg || !addTrainerId}
            loading={ptLoading}
            onClick={async () => {
              if (!ptPkg || !addTrainerId) return;
              setPtLoading(true);
              try {
                await apiPost("/package-trainer-assignments", {
                  packageId: ptPkg.id,
                  trainerId: addTrainerId,
                });
                message.success("Đã gán HLV");
                await openPackageTrainers(ptPkg);
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setPtLoading(false);
              }
            }}
          >
            Thêm
          </Button>
        </div>
        <Table<PtAssignRow>
          size="small"
          rowKey="id"
          loading={ptLoading}
          dataSource={ptRows}
          pagination={false}
          columns={[
            {
              title: "HLV",
              render: (_, r) => (
                <div>
                  <div className="font-medium">{r.trainer.user.fullName}</div>
                  <div className="text-xs text-slate-500">{r.trainer.user.email}</div>
                </div>
              ),
            },
            {
              title: "",
              width: 100,
              render: (_, r) => (
                <Button
                  size="small"
                  danger
                  type="link"
                  onClick={async () => {
                    setPtLoading(true);
                    try {
                      await apiDelete(`/package-trainer-assignments/${r.id}`);
                      message.success("Đã gỡ");
                      if (ptPkg) await openPackageTrainers(ptPkg);
                    } catch (e) {
                      message.error(getErrorMessage(e));
                    } finally {
                      setPtLoading(false);
                    }
                  }}
                >
                  Gỡ
                </Button>
              ),
            },
          ]}
        />
      </Modal>
    </div>
  );
}
