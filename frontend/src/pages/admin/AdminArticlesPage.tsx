import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, Modal, Select, Space, Switch, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiDelete, apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import type { ArticleDetail, ArticleListItem, ArticleStatus, ArticleTopicRef } from "@/api/types";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { articleStatusLabelVi } from "@/lib/statusLabels";
import { isEmptyRichText } from "@/lib/html";

const MAX_COVER_BYTES = 4 * 1024 * 1024;

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-]/g, "")
    .replace(/\-+/g, "-");
}

export function AdminArticlesPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);

  const [rows, setRows] = useState<ArticleListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editorContent, setEditorContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form] = Form.useForm();
  const [topics, setTopics] = useState<ArticleTopicRef[]>([]);
  const [coverDataUrl, setCoverDataUrl] = useState<string | null>(null);

  const fetchTopics = useCallback(async () => {
    try {
      const list = await apiGet<ArticleTopicRef[]>("/article-topics");
      setTopics(list);
    } catch {
      setTopics([]);
    }
  }, []);

  useEffect(() => {
    void fetchTopics();
  }, [fetchTopics]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<ArticleListItem>("/articles", {
        page,
        limit: pageSize,
        includeDrafts: "true",
        q: search.trim() ? search.trim() : undefined,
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
    if (!open) return;
    if (!editId) return;
    // for edit: ensure we have content HTML
    (async () => {
      setSubmitting(true);
      try {
        const detail = await apiGet<ArticleDetail>(`/articles/${editId}`);
        setEditorContent(detail.content ?? "");
        setCoverDataUrl(detail.coverImageUrl && detail.coverImageUrl.length > 0 ? detail.coverImageUrl : null);
        form.setFieldsValue({
          title: detail.title,
          slug: detail.slug ?? "",
          summary: detail.summary ?? "",
          statusPublished: detail.status === "PUBLISHED",
          topicId: detail.topicId ?? undefined,
        });
      } catch (e) {
        message.error(getErrorMessage(e));
        setOpen(false);
      } finally {
        setSubmitting(false);
      }
    })();
  }, [open, editId, form, message]);

  const openCreate = () => {
    setEditId(null);
    setEditorContent("");
    setCoverDataUrl(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (row: ArticleListItem) => {
    setEditId(row.id);
    setEditorContent("");
    setCoverDataUrl(null);
    setOpen(true);
  };

  const statusTagColor = useMemo(
    () => ({
      DRAFT: "default",
      PUBLISHED: "success",
    }),
    []
  );

  const columns: ColumnsType<ArticleListItem> = [
    {
      title: "Tiêu đề",
      dataIndex: "title",
      ellipsis: true,
      render: (_v, r) => (
        <div className="min-w-0">
          <div className="truncate font-medium">{r.title}</div>
          <div className="text-xs text-slate-500">
            Slug: {r.slug ?? "—"}
            {r.topic?.name ? ` · ${r.topic.name}` : ""}
          </div>
        </div>
      ),
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 110,
      render: (s: ArticleStatus) => (
        <Tag color={statusTagColor[s]}>{articleStatusLabelVi(s)}</Tag>
      ),
    },
    {
      title: "Tác giả",
      dataIndex: "author",
      width: 180,
      render: (a) => <span>{a?.fullName ?? "—"}</span>,
    },
    {
      title: "Cập nhật",
      dataIndex: "updatedAt",
      width: 170,
      render: (t: string) => <span>{t ? new Date(t).toLocaleString() : "—"}</span>,
    },
    {
      title: "",
      key: "act",
      width: 260,
      fixed: "right",
      render: (_v, r) => (
        <Space wrap>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>
            Sửa
          </Button>
          <Button
            size="small"
            onClick={async () => {
              setSubmitting(true);
              try {
                await apiPatch(`/articles/${r.id}/publish`, {
                  publish: r.status !== "PUBLISHED",
                });
                message.success("Đã cập nhật trạng thái");
                fetchData();
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {r.status === "PUBLISHED" ? "Đưa về nháp" : "Xuất bản"}
          </Button>
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={async () => {
              Modal.confirm({
                title: "Xóa bài viết?",
                content: "Thao tác này không thể hoàn tác.",
                okText: "Xóa",
                okType: "danger",
                cancelText: "Hủy",
                onOk: async () => {
                  setSubmitting(true);
                  try {
                    await apiDelete(`/articles/${r.id}`);
                    message.success("Đã xóa");
                    fetchData();
                  } catch (e) {
                    message.error(getErrorMessage(e));
                  } finally {
                    setSubmitting(false);
                  }
                },
              });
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
        title="Bài viết (Admin)"
        description="Soạn thảo bằng React Quill — chèn ảnh lưu base64 trong nội dung; hiển thị công khai dạng HTML."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Tạo bài viết
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input.Search
            allowClear
            placeholder="Tìm theo tiêu đề..."
            style={{ width: 260 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={() => {
              setPage(1);
              fetchData();
            }}
          />
        </div>
      </div>

      <Table<ArticleListItem>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 980 }}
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
        title={editId ? "Sửa bài viết" : "Tạo bài viết"}
        open={open}
        onCancel={() => setOpen(false)}
        okText={editId ? "Lưu" : "Tạo"}
        confirmLoading={submitting}
        onOk={async () => {
          const v = await form.validateFields();
          const title = String(v.title).trim();
          const statusPublished = Boolean(v.statusPublished);
          const slugValue = String(v.slug ?? "").trim() || undefined;
          const summaryRaw = String(v.summary ?? "").trim();
          const summaryValue =
            summaryRaw && !isEmptyRichText(summaryRaw) ? summaryRaw : undefined;
          const topicIdVal = v.topicId as string | undefined;
          const coverImageUrl =
            coverDataUrl != null && coverDataUrl.length > 0
              ? coverDataUrl
              : editId
                ? null
                : undefined;

          if (isEmptyRichText(editorContent)) {
            message.error("Nội dung bài viết không được rỗng");
            return;
          }

          setSubmitting(true);
          try {
            const status: ArticleStatus = statusPublished ? "PUBLISHED" : "DRAFT";
            if (!editId) {
              await apiPost("/articles", {
                title,
                slug: slugValue,
                summary: summaryValue,
                content: editorContent,
                status,
                topicId: topicIdVal || undefined,
                coverImageUrl,
              });
            } else {
              await apiPatch(`/articles/${editId}`, {
                title,
                slug: slugValue ?? null,
                summary: summaryValue ?? null,
                content: editorContent,
                status,
                topicId: topicIdVal ?? null,
                coverImageUrl,
              });
            }
            message.success(editId ? "Đã lưu" : "Đã tạo");
            setOpen(false);
            fetchData();
          } catch (e) {
            message.error(getErrorMessage(e));
          } finally {
            setSubmitting(false);
          }
        }}
        width={980}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ statusPublished: true }}
          onValuesChange={(changed, all) => {
            if (changed.title && !all.slug) {
              form.setFieldValue("slug", slugify(changed.title));
            }
          }}
        >
          <Form.Item label="Tiêu đề" name="title" rules={[{ required: true, message: "Vui lòng nhập tiêu đề" }]}>
            <Input />
          </Form.Item>
          <Form.Item label="Slug (tuỳ chọn)" name="slug" tooltip="Dùng cho URL nếu sau này phát triển public route.">
            <Input />
          </Form.Item>
          <Form.Item label="Tóm tắt (tuỳ chọn)" name="summary" getValueFromEvent={(x) => x}>
            <RichTextEditor
              minHeight={140}
              placeholder="Đoạn mở đầu — có thể in đậm, liệt kê, ảnh nhỏ…"
            />
          </Form.Item>
          <Form.Item label="Chủ đề" name="topicId">
            <Select
              allowClear
              placeholder="Chọn chủ đề"
              options={topics.map((t) => ({ value: t.id, label: t.name }))}
            />
          </Form.Item>
          <Form.Item label="Ảnh bìa (base64 trong CSDL)">
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3">
              {coverDataUrl?.startsWith("data:image") ? (
                <img
                  src={coverDataUrl}
                  alt=""
                  className="mb-2 max-h-44 w-full max-w-md rounded-md border border-slate-200 object-contain"
                />
              ) : (
                <div className="mb-2 text-sm text-slate-500">Chưa chọn ảnh bìa</div>
              )}
              <Space wrap>
                <input
                  type="file"
                  accept="image/*"
                  className="text-sm"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (e.target) e.target.value = "";
                    if (!f || !f.type.startsWith("image/")) return;
                    if (f.size > MAX_COVER_BYTES) {
                      message.warning("Ảnh tối đa 4MB");
                      return;
                    }
                    const r = new FileReader();
                    r.onload = () => setCoverDataUrl(String(r.result ?? ""));
                    r.readAsDataURL(f);
                  }}
                />
                {coverDataUrl ? (
                  <Button size="small" type="link" danger onClick={() => setCoverDataUrl(null)}>
                    Xóa ảnh bìa
                  </Button>
                ) : null}
              </Space>
            </div>
          </Form.Item>
          <Form.Item label="Trạng thái" name="statusPublished" valuePropName="checked">
            <Switch checkedChildren="Đã xuất bản" unCheckedChildren="Nháp" />
          </Form.Item>
          <Form.Item label="Nội dung">
            <RichTextEditor
              value={editorContent}
              onChange={setEditorContent}
              minHeight={380}
              placeholder="Nội dung chính — dùng nút ảnh trên thanh công cụ để chèn base64."
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

