import { App, Button, Card, Empty, Input, List, Modal, Select, Space, Tag, Typography } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import type { ArticleDetail, ArticleListItem, ArticleTopicRef } from "@/api/types";
import { RichHtmlContent } from "@/components/common/RichHtmlContent";
import { getErrorMessage } from "@/lib/error";
import { stripHtml } from "@/lib/html";
import { articleStatusLabelVi } from "@/lib/statusLabels";

type ViewMode = "ALL" | "SAVED";

export function ArticlesPage() {
  const { message } = App.useApp();

  const [mode, setMode] = useState<ViewMode>("ALL");
  const [search, setSearch] = useState("");
  const [topicId, setTopicId] = useState<string | undefined>(undefined);
  const [topics, setTopics] = useState<ArticleTopicRef[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ArticleListItem[]>([]);
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [selected, setSelected] = useState<ArticleDetail | null>(null);
  const [selectedIsSaved, setSelectedIsSaved] = useState(false);

  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await apiGet<ArticleTopicRef[]>("/article-topics");
        if (!cancelled) setTopics(list);
      } catch {
        if (!cancelled) setTopics([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === "SAVED") {
        const res = await apiGetPaginated<ArticleListItem>("/articles/me/saves", {
          page,
          limit,
        });
        setRows(res.data);
        setTotal(res.meta.total);
        return;
      }

      const res = await apiGetPaginated<ArticleListItem>("/articles", {
        page,
        limit,
        q: search.trim() ? search.trim() : undefined,
        topicId: topicId || undefined,
        includeSaved: "true",
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [mode, page, limit, search, topicId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onOpen = useCallback(
    async (item: ArticleListItem) => {
      setModalOpen(true);
      setModalLoading(true);
      setSelectedIsSaved(Boolean(item.isSaved));
      try {
        const detail = await apiGet<ArticleDetail>(`/articles/${item.id}`);
        setSelected(detail);
      } catch (e) {
        message.error(getErrorMessage(e));
        setModalOpen(false);
      } finally {
        setModalLoading(false);
      }
    },
    [message]
  );

  const refreshAfterSave = useCallback(async () => {
    // refresh list for current tab
    await fetchData();
  }, [fetchData]);

  const toggleSave = useCallback(
    async (id: string, nextSaved: boolean) => {
      setSavingId(id);
      try {
        if (nextSaved) {
          await apiPost(`/articles/${id}/save`, {});
        } else {
          await apiPatch(`/articles/${id}/save`, {});
        }
        setSelectedIsSaved(nextSaved);
        message.success(nextSaved ? "Đã lưu bài viết" : "Đã bỏ lưu");
        await refreshAfterSave();
      } catch (e) {
        message.error(getErrorMessage(e));
      } finally {
        setSavingId(null);
      }
    },
    [message, refreshAfterSave]
  );

  const statusTagColor = useMemo(
    () => ({
      DRAFT: "default",
      PUBLISHED: "success",
    }),
    []
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Typography.Title level={4} className="!mb-0 !mt-0">
            Bài viết
          </Typography.Title>
          <Typography.Text type="secondary" className="block">
            Hiển thị các bài viết hữu ích dành cho hội viên.
          </Typography.Text>
        </div>

        <Space wrap>
          <Select<ViewMode>
            value={mode}
            onChange={(v) => {
              setPage(1);
              setMode(v);
            }}
            options={[
              { value: "ALL", label: "Tất cả" },
              { value: "SAVED", label: "Đã lưu" },
            ]}
            style={{ width: 160 }}
          />
          {mode === "ALL" ? (
            <Select
              allowClear
              placeholder="Chủ đề"
              style={{ width: 200 }}
              value={topicId}
              onChange={(v) => {
                setPage(1);
                setTopicId(v);
              }}
              options={topics.map((t) => ({ value: t.id, label: t.name }))}
            />
          ) : null}
          <Input.Search
            allowClear
            placeholder="Tìm theo tiêu đề..."
            style={{ width: 260 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={(v) => {
              setPage(1);
              setSearch(v);
            }}
          />
        </Space>
      </div>

      {loading ? (
        <div className="py-10 text-center text-slate-500">Đang tải...</div>
      ) : rows.length === 0 ? (
        <Empty description={mode === "SAVED" ? "Bạn chưa lưu bài viết nào" : "Không có bài viết phù hợp"} />
      ) : (
        <List
          itemLayout="vertical"
          dataSource={rows}
          renderItem={(item) => (
            <List.Item key={item.id}>
              <Card
                hoverable
                onClick={() => onOpen(item)}
                className="cursor-pointer"
                title={
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{item.title}</span>
                    <Tag color={statusTagColor[item.status]}>{articleStatusLabelVi(item.status)}</Tag>
                    {item.topic?.name ? <Tag>{item.topic.name}</Tag> : null}
                    {item.isSaved ? <Tag color="processing">Đã lưu</Tag> : null}
                  </div>
                }
                extra={
                  <Button
                    type={item.isSaved ? "default" : "primary"}
                    size="small"
                    icon={<SaveOutlined />}
                    loading={savingId === item.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSave(item.id, !item.isSaved);
                    }}
                  >
                    {item.isSaved ? "Bỏ lưu" : "Lưu"}
                  </Button>
                }
              >
                <Typography.Paragraph className="!mb-2 line-clamp-3 text-slate-600">
                  {item.summary ? stripHtml(item.summary) : "—"}
                </Typography.Paragraph>
                <Typography.Text type="secondary" className="text-xs">
                  Bởi {item.author?.fullName ?? "—"} • {dayjs(item.createdAt).format("DD/MM/YYYY HH:mm")}
                </Typography.Text>
              </Card>
            </List.Item>
          )}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: false,
            onChange: (p) => setPage(p),
          }}
        />
      )}

      <Modal
        open={modalOpen}
        title={selected?.title ?? "Bài viết"}
        width={920}
        confirmLoading={modalLoading}
        onCancel={() => setModalOpen(false)}
        footer={
          selected ? (
            <div className="flex w-full items-center justify-between">
              <div className="text-sm text-slate-500">
                {selected.author?.fullName ? `Bởi ${selected.author.fullName}` : null}{" "}
                {selected.createdAt ? `• ${dayjs(selected.createdAt).format("DD/MM/YYYY HH:mm")}` : null}
              </div>
              <Space>
                <Button
                  type={selectedIsSaved ? "default" : "primary"}
                  icon={<SaveOutlined />}
                  loading={savingId === selected.id}
                  onClick={() => toggleSave(selected.id, !selectedIsSaved)}
                >
                  {selectedIsSaved ? "Bỏ lưu" : "Lưu"}
                </Button>
                <Button onClick={() => setModalOpen(false)}>Đóng</Button>
              </Space>
            </div>
          ) : null
        }
        bodyStyle={{ padding: 16 }}
      >
        {selected ? (
          <div className="article-content">
            <div className="mb-4 flex flex-wrap gap-2 text-sm text-slate-600">
              <Tag color={statusTagColor[selected.status]}>{articleStatusLabelVi(selected.status)}</Tag>
              {selected.topic?.name ? <Tag>{selected.topic.name}</Tag> : null}
            </div>
            {selected.coverImageUrl ? (
              <img
                src={selected.coverImageUrl}
                alt=""
                className="mb-4 max-h-72 w-full rounded-lg object-cover"
              />
            ) : null}
            {selected.summary?.trim() ? (
              <div className="mb-4 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-sm">
                <RichHtmlContent html={selected.summary} />
              </div>
            ) : null}
            <RichHtmlContent html={selected.content} />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

