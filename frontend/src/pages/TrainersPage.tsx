import { UserOutlined } from "@ant-design/icons";
import { App, Avatar, Button, Input, Modal, Space, Table, Tag, Typography } from "antd";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiGet, apiGetPaginated, apiPost } from "@/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";
import type { ColumnsType } from "antd/es/table";

interface TrainerRow {
  id: string;
  pricePerSession: unknown;
  isActive: boolean;
  user: { fullName: string; email: string; phone?: string | null; avatarUrl?: string | null };
}

interface MyApproval {
  trainerId: string;
  status: string;
  trainer: { user: { fullName: string } };
}

function trainerAvatarSrc(url: string | null | undefined): string | undefined {
  const u = url?.trim();
  if (!u) return undefined;
  if (u.startsWith("http://") || u.startsWith("https://") || u.startsWith("data:image/")) return u;
  return undefined;
}

function TrainerTableAvatar({ row }: { row: TrainerRow }) {
  const src = trainerAvatarSrc(row.user.avatarUrl);
  const initial = row.user.fullName?.trim().charAt(0)?.toUpperCase() || "?";
  if (src) {
    return <Avatar size={44} src={src} alt={row.user.fullName} />;
  }
  return (
    <Avatar
      size={44}
      style={{
        background: "linear-gradient(135deg, #0d9488 0%, #6366f1 100%)",
        fontWeight: 600,
      }}
    >
      {initial}
    </Avatar>
  );
}

export function TrainersPage() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const isMember = user?.role === "MEMBER";
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<TrainerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [myApprovals, setMyApprovals] = useState<MyApproval[]>([]);
  const [reqOpen, setReqOpen] = useState(false);
  const [reqTrainer, setReqTrainer] = useState<TrainerRow | null>(null);
  const [reqNote, setReqNote] = useState("");
  const [reqSubmit, setReqSubmit] = useState(false);

  const statusByTrainer = useCallback(() => {
    const m = new Map<string, string>();
    for (const a of myApprovals) {
      m.set(a.trainerId, a.status);
    }
    return m;
  }, [myApprovals]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<TrainerRow>("/trainers", { page, limit });
      setRows(res.data);
      setTotal(res.meta.total);
      if (isMember) {
        const mine = await apiGet<MyApproval[]>("/trainer-approvals/me");
        setMyApprovals(mine);
      }
    } finally {
      setLoading(false);
    }
  }, [page, limit, isMember]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const st = statusByTrainer();

  const columns: ColumnsType<TrainerRow> = useMemo(() => {
    const base: ColumnsType<TrainerRow> = [
      {
        title: "",
        key: "av",
        width: 72,
        align: "center",
        fixed: "left",
        render: (_, r) => <TrainerTableAvatar row={r} />,
      },
      {
        title: "Họ tên",
        key: "name",
        width: 168,
        ellipsis: { showTitle: true },
        render: (_, r) => (
          <Typography.Text strong ellipsis={{ tooltip: r.user.fullName }}>
            {r.user.fullName?.trim() || "—"}
          </Typography.Text>
        ),
      },
      {
        title: "Email",
        key: "email",
        width: 220,
        ellipsis: { showTitle: true },
        render: (_, r) => {
          const e = r.user.email?.trim();
          return (
            <Typography.Text ellipsis={{ tooltip: e || undefined }} className="!text-slate-700">
              {e || "—"}
            </Typography.Text>
          );
        },
      },
      {
        title: "SĐT",
        key: "phone",
        width: 124,
        ellipsis: { showTitle: true },
        render: (_, r) => {
          const p = r.user.phone?.trim();
          return (
            <Typography.Text ellipsis={{ tooltip: p || undefined }}>
              {p || "—"}
            </Typography.Text>
          );
        },
      },
      {
        title: "Giá / buổi",
        key: "price",
        width: 120,
        align: "right",
        render: (_, r) => (
          <span className="whitespace-nowrap font-medium text-slate-800">
            {Number(r.pricePerSession).toLocaleString("vi-VN")} ₫
          </span>
        ),
      },
      {
        title: "Trạng thái",
        key: "st",
        width: 118,
        render: (_, r) =>
          r.isActive ? <Tag color="green">Hoạt động</Tag> : <Tag>Nghỉ</Tag>,
      },
    ];

    if (isMember) {
      base.push({
        title: "Tham gia HLV",
        key: "join",
        width: 200,
        fixed: "right",
        align: "center",
        render: (_, r) => {
          if (!r.isActive) return <span className="text-slate-400">—</span>;
          const status = st.get(r.id);
          if (status === "APPROVED") return <Tag color="success">Đã được chấp nhận</Tag>;
          if (status === "PENDING") return <Tag color="processing">Đang chờ duyệt</Tag>;
          if (status === "REJECTED")
            return <Tag color="default">Đã từ chối — có thể gửi lại</Tag>;
          return (
            <Button
              size="small"
              type="primary"
              onClick={() => {
                setReqTrainer(r);
                setReqNote("");
                setReqOpen(true);
              }}
            >
              Xin tham gia
            </Button>
          );
        },
      });
    }

    return base;
  }, [isMember, st]);

  return (
    <div>
      <Typography.Title level={4} className="!mb-4 !mt-0">
        Huấn luyện viên
      </Typography.Title>
      <Table<TrainerRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        tableLayout="fixed"
        className="trainers-directory-table"
        scroll={{ x: isMember ? 1020 : 860 }}
        pagination={{
          current: page,
          pageSize: limit,
          total,
          showSizeChanger: false,
          onChange: (p) => setPage(p),
        }}
      />

      <Modal
        title={reqTrainer ? `Xin tham gia — ${reqTrainer.user.fullName}` : "Xin tham gia HLV"}
        open={reqOpen}
        onCancel={() => setReqOpen(false)}
        okText="Gửi yêu cầu"
        confirmLoading={reqSubmit}
        onOk={async () => {
          if (!reqTrainer) return;
          setReqSubmit(true);
          try {
            await apiPost("/trainer-approvals/request", {
              trainerId: reqTrainer.id,
              memberNote: reqNote.trim() || undefined,
            });
            message.success("Đã gửi yêu cầu");
            setReqOpen(false);
            fetchData();
          } catch (e) {
            message.error(getErrorMessage(e));
          } finally {
            setReqSubmit(false);
          }
        }}
      >
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2">
          {reqTrainer ? <TrainerTableAvatar row={reqTrainer} /> : <Avatar size={44} icon={<UserOutlined />} />}
          <div className="min-w-0">
            <div className="font-semibold text-slate-900">{reqTrainer?.user.fullName}</div>
            {reqTrainer?.user.email ? (
              <Typography.Text type="secondary" className="!text-xs">
                {reqTrainer.user.email}
              </Typography.Text>
            ) : null}
          </div>
        </div>
        <Typography.Paragraph type="secondary" className="!text-sm">
          HLV sẽ nhận thông báo trong mục &quot;Duyệt học viên&quot;. Sau khi được chấp nhận, bạn có thể nhận thông
          báo lịch tập từ HLV.
        </Typography.Paragraph>
        <Space direction="vertical" className="w-full">
          <span className="text-sm text-slate-600">Ghi chú (tuỳ chọn)</span>
          <Input.TextArea
            rows={2}
            value={reqNote}
            onChange={(e) => setReqNote(e.target.value)}
            maxLength={500}
            showCount
          />
        </Space>
      </Modal>
    </div>
  );
}
