import { MailOutlined, PhoneOutlined, UserOutlined } from "@ant-design/icons";
import { App, Card, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useState } from "react";
import { apiGet } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";

interface Row {
  id: string;
  status: string;
  createdAt: string;
  reviewedAt?: string | null;
  member: {
    memberCode: string;
    user: { fullName: string; email: string; phone?: string | null };
  };
}

export function TrainerStudentsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Row[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<Row[]>("/trainer-approvals/trainer", { status: "APPROVED" });
      setRows(data);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: ColumnsType<Row> = [
    {
      title: "Học viên",
      key: "m",
      render: (_, r) => (
        <div>
          <div className="flex items-center gap-2 font-medium">
            <UserOutlined className="text-slate-400" />
            {r.member.user.fullName}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
            <span>
              <MailOutlined className="mr-1" />
              {r.member.user.email}
            </span>
            {r.member.user.phone ? (
              <span>
                <PhoneOutlined className="mr-1" />
                {r.member.user.phone}
              </span>
            ) : null}
          </div>
          <div className="text-xs text-slate-500">Mã HV: {r.member.memberCode}</div>
        </div>
      ),
    },
    {
      title: "Trạng thái",
      width: 120,
      render: () => <Tag color="success">Đã chấp nhận</Tag>,
    },
    {
      title: "Duyệt lúc",
      key: "rev",
      width: 180,
      render: (_, r) => {
        const t = r.reviewedAt ?? r.createdAt;
        return new Date(t).toLocaleString("vi-VN");
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Học viên của tôi"
        description="Danh sách hội viên đã được bạn chấp nhận — có thể gửi thông báo từ mục Thông báo."
      />
      <Card className="!rounded-2xl border-slate-100">
        <Typography.Paragraph type="secondary" className="!text-sm">
          Chỉ hiển thị các hội viên có trạng thái <Tag color="success">đã chấp nhận</Tag> trong luồng ghép HLV.
        </Typography.Paragraph>
        <Table<Row>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{ pageSize: 15 }}
          locale={{ emptyText: "Chưa có học viên đã duyệt" }}
        />
      </Card>
    </div>
  );
}
