import { EditOutlined, UserOutlined } from "@ant-design/icons";
import { App, Avatar, Button, Form, Input, InputNumber, Modal, Switch, Table, Tag, Upload } from "antd";
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { TrainerRichTextEditor } from "@/components/admin/TrainerRichTextEditor";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import type { ColumnsType } from "antd/es/table";

const AVATAR_MAX_BYTES = 4 * 1024 * 1024;

interface TrainerUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
}

interface TrainerRow {
  id: string;
  pricePerSession: unknown;
  commissionPercent?: unknown;
  isActive: boolean;
  bio?: string | null;
  specialties?: string | null;
  certificateSummary?: string | null;
  user: TrainerUser;
}

interface TrainerDetail extends TrainerRow {
  user: TrainerUser & { email: string };
}

export function AdminTrainersPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<TrainerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<TrainerDetail | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<TrainerRow>("/trainers", {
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

  const startEdit = async (row: TrainerRow) => {
    setEditLoading(true);
    try {
      const detail = await apiGet<TrainerDetail>(`/trainers/${row.id}`);
      setEditing(detail);
      editForm.setFieldsValue({
        pricePerSession: Number(detail.pricePerSession),
        commissionPercent:
          detail.commissionPercent != null ? Number(detail.commissionPercent) : undefined,
        bio: detail.bio ?? "",
        specialties: detail.specialties ?? "",
        certificateSummary: detail.certificateSummary ?? "",
        isActive: detail.isActive,
        avatarUrl: detail.user.avatarUrl ?? undefined,
      });
    } catch (e) {
      message.error(getErrorMessage(e));
      setEditing(null);
    } finally {
      setEditLoading(false);
    }
  };

  const columns: ColumnsType<TrainerRow> = [
    {
      title: "",
      key: "av",
      width: 56,
      render: (_, r) => (
        <Avatar
          size={40}
          src={r.user.avatarUrl ?? undefined}
          icon={<UserOutlined />}
          className="shrink-0 bg-slate-200"
        />
      ),
    },
    { title: "Họ tên", key: "name", ellipsis: true, render: (_, r) => r.user.fullName },
    { title: "Email", key: "email", ellipsis: true, responsive: ["md"], render: (_, r) => r.user.email },
    {
      title: "Giá / buổi",
      key: "price",
      width: 130,
      render: (_, r) => `${Number(r.pricePerSession).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "TT",
      width: 88,
      render: (_, r) =>
        r.isActive ? <Tag color="success">Mở</Tag> : <Tag>Nghỉ</Tag>,
    },
    {
      title: "",
      key: "e",
      width: 88,
      fixed: "right",
      render: (_, r) => (
        <Button type="link" size="small" icon={<EditOutlined />} onClick={() => void startEdit(r)}>
          Sửa
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Huấn luyện viên (Admin)"
        description="Ảnh đại diện (tài khoản), giới thiệu HTML đầy đủ định dạng, chuyên môn và chứng chỉ."
      />
      <div className="mb-3">
        <CrudToolbar
          placeholder="Tìm tên, email, SĐT..."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          onSearch={(v) => {
            setPage(1);
            setSearch(v);
          }}
          onAdd={() => setCreateOpen(true)}
          addLabel="Thêm HLV"
          extra={
            <span className="text-sm text-slate-600">
              Chỉ HLV đang hoạt động:{" "}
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

      <Table<TrainerRow>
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
        title="Thêm huấn luyện viên"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => createForm.submit()}
        destroyOnClose
        width={720}
        bodyStyle={{ maxHeight: "80vh", overflowY: "auto" }}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={async (v: Record<string, unknown>) => {
            setSubmitting(true);
            try {
              await apiPost("/trainers", {
                email: String(v.email).trim().toLowerCase(),
                password: v.password,
                fullName: v.fullName,
                phone: v.phone || undefined,
                pricePerSession: v.pricePerSession,
                commissionPercent: v.commissionPercent ?? undefined,
                bio: (v.bio as string) || undefined,
                specialties: (v.specialties as string) || undefined,
                certificateSummary: (v.certificateSummary as string) || undefined,
                avatarUrl: (v.avatarUrl as string) || undefined,
              });
              message.success("Đã tạo HLV");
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
          <Form.Item label="Ảnh đại diện">
            <div className="flex flex-wrap items-center gap-3">
              <Form.Item noStyle shouldUpdate={(p, c) => p.avatarUrl !== c.avatarUrl}>
                {() => (
                  <Avatar
                    size={64}
                    src={(createForm.getFieldValue("avatarUrl") as string) || undefined}
                    icon={<UserOutlined />}
                  />
                )}
              </Form.Item>
              <Upload
                accept="image/png,image/jpeg,image/webp,image/gif"
                showUploadList={false}
                beforeUpload={(file) => {
                  if (file.size > AVATAR_MAX_BYTES) {
                    message.error("Ảnh tối đa 4MB");
                    return false;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    createForm.setFieldValue("avatarUrl", reader.result as string);
                  };
                  reader.readAsDataURL(file);
                  return false;
                }}
              >
                <Button type="dashed">Chọn ảnh</Button>
              </Upload>
            </div>
          </Form.Item>
          <Form.Item name="avatarUrl" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="pricePerSession" label="Giá / buổi (₫)" rules={[{ required: true }]}>
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="commissionPercent" label="Hoa hồng (%)">
            <InputNumber min={0} max={100} className="!w-full" placeholder="Tuỳ chọn" />
          </Form.Item>
          <Form.Item name="bio" label="Giới thiệu" getValueFromEvent={(x) => x}>
            <TrainerRichTextEditor placeholder="Giới thiệu chuyên nghiệp — hiển thị công khai nếu có trang HLV." />
          </Form.Item>
          <Form.Item name="specialties" label="Chuyên môn" getValueFromEvent={(x) => x}>
            <TrainerRichTextEditor
              minHeight={140}
              placeholder="Ví dụ: sức mạnh, giảm mỡ, mobility…"
            />
          </Form.Item>
          <Form.Item name="certificateSummary" label="Chứng chỉ & đào tạo" getValueFromEvent={(x) => x}>
            <TrainerRichTextEditor
              minHeight={140}
              placeholder="Chứng chỉ, khóa học, kinh nghiệm…"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Sửa HLV"
        open={editLoading || !!editing}
        onCancel={() => {
          setEditing(null);
          setEditLoading(false);
          editForm.resetFields();
        }}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => editForm.submit()}
        destroyOnClose
        width={720}
        bodyStyle={{ maxHeight: "80vh", overflowY: "auto" }}
      >
        {editLoading ? (
          <div className="py-8 text-center text-slate-500">Đang tải…</div>
        ) : (
          <Form
            form={editForm}
            layout="vertical"
            onFinish={async (v: {
              pricePerSession: number;
              commissionPercent?: number;
              bio?: string;
              specialties?: string;
              certificateSummary?: string;
              isActive: boolean;
              avatarUrl?: string;
            }) => {
              if (!editing) return;
              setSubmitting(true);
              try {
                await apiPatch(`/trainers/${editing.id}`, {
                  pricePerSession: v.pricePerSession,
                  commissionPercent: v.commissionPercent ?? null,
                  bio: v.bio || null,
                  specialties: v.specialties || null,
                  certificateSummary: v.certificateSummary || null,
                  isActive: v.isActive,
                  avatarUrl: v.avatarUrl ?? null,
                });
                message.success("Đã cập nhật");
                setEditing(null);
                editForm.resetFields();
                fetchData();
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setSubmitting(false);
              }
            }}
          >
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2">
              <Avatar
                size={56}
                src={editing?.user?.avatarUrl ?? undefined}
                icon={<UserOutlined />}
              />
              <div>
                <div className="font-medium">{editing?.user.fullName}</div>
                <div className="text-sm text-slate-500">{editing?.user.email}</div>
              </div>
            </div>
            <Form.Item label="Đổi ảnh đại diện">
              <div className="flex flex-wrap items-center gap-3">
                <Form.Item noStyle shouldUpdate={(p, c) => p.avatarUrl !== c.avatarUrl}>
                  {() => (
                    <Avatar
                      size={64}
                      src={(editForm.getFieldValue("avatarUrl") as string) || undefined}
                      icon={<UserOutlined />}
                    />
                  )}
                </Form.Item>
                <Upload
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  showUploadList={false}
                  beforeUpload={(file) => {
                    if (file.size > AVATAR_MAX_BYTES) {
                      message.error("Ảnh tối đa 4MB");
                      return false;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      editForm.setFieldValue("avatarUrl", reader.result as string);
                    };
                    reader.readAsDataURL(file);
                    return false;
                  }}
                >
                  <Button type="dashed">Chọn ảnh mới</Button>
                </Upload>
              </div>
              <Form.Item name="avatarUrl" hidden>
                <Input />
              </Form.Item>
            </Form.Item>
            <Form.Item name="pricePerSession" label="Giá / buổi (₫)" rules={[{ required: true }]}>
              <InputNumber min={0} className="!w-full" />
            </Form.Item>
            <Form.Item name="commissionPercent" label="Hoa hồng (%)">
              <InputNumber min={0} max={100} className="!w-full" placeholder="Tuỳ chọn" />
            </Form.Item>
            <Form.Item name="bio" label="Giới thiệu" getValueFromEvent={(x) => x}>
              <TrainerRichTextEditor />
            </Form.Item>
            <Form.Item name="specialties" label="Chuyên môn" getValueFromEvent={(x) => x}>
              <TrainerRichTextEditor minHeight={140} />
            </Form.Item>
            <Form.Item name="certificateSummary" label="Chứng chỉ & đào tạo" getValueFromEvent={(x) => x}>
              <TrainerRichTextEditor minHeight={140} />
            </Form.Item>
            <Form.Item name="isActive" label="Đang nhận lịch" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  );
}
