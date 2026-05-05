import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import { App, Button, Card, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPatch } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";

interface ApprovalRow {
  id: string;
  status: string;
  createdAt: string;
  memberNote?: string | null;
  member: {
    memberCode: string;
    user: { fullName: string; email: string; phone?: string | null };
  };
}

export function TrainerApprovalsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<ApprovalRow[]>([]);
  const [acting, setActing] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<ApprovalRow[]>("/trainer-approvals/trainer", {
        status: "PENDING",
      });
      setRows(data);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const columns: ColumnsType<ApprovalRow> = [
    {
      title: "Hội viên",
      render: (_, r) => (
        <div>
          <div className="font-medium">{r.member.user.fullName}</div>
          <div className="text-xs text-slate-500">{r.member.user.email}</div>
          <div className="text-xs text-slate-500">Mã: {r.member.memberCode}</div>
        </div>
      ),
    },
    {
      title: "Ghi chú HV",
      dataIndex: "memberNote",
      ellipsis: true,
      render: (v: string | null) => v || "—",
    },
    {
      title: "Gửi lúc",
      dataIndex: "createdAt",
      width: 180,
      render: (t: string) => new Date(t).toLocaleString("vi-VN"),
    },
    {
      title: "",
      key: "act",
      width: 200,
      render: (_, r) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<CheckOutlined />}
            loading={acting === r.id}
            onClick={async () => {
              setActing(r.id);
              try {
                await apiPatch(`/trainer-approvals/${r.id}/review`, { approve: true });
                message.success("Đã chấp nhận");
                fetchData();
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setActing(null);
              }
            }}
          >
            Chấp nhận
          </Button>
          <Button
            danger
            size="small"
            icon={<CloseOutlined />}
            loading={acting === r.id}
            onClick={async () => {
              setActing(r.id);
              try {
                await apiPatch(`/trainer-approvals/${r.id}/review`, { approve: false });
                message.info("Đã từ chối");
                fetchData();
              } catch (e) {
                message.error(getErrorMessage(e));
              } finally {
                setActing(null);
              }
            }}
          >
            Từ chối
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Phê duyệt học viên"
        description="Danh sách hội viên xin tham gia nhóm HLV của bạn (theo đặc tả UC-05)."
      />
      <Card className="!rounded-2xl border-slate-100">
        <Typography.Paragraph type="secondary" className="!text-sm">
          Chỉ học viên đã được <Tag color="success">chấp nhận</Tag> mới nhận thông báo gửi từ mục Thông báo →
          &quot;Gửi cho học viên đã duyệt&quot;.
        </Typography.Paragraph>
        <Table<ApprovalRow>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={false}
          locale={{ emptyText: "Không có yêu cầu chờ duyệt" }}
        />
      </Card>
    </div>
  );
}
