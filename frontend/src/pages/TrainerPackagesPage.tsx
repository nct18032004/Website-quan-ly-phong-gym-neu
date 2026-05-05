import { CalendarOutlined, GiftOutlined } from "@ant-design/icons";
import { App, Button, Card, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiGet } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";

interface PkgRow {
  id: string;
  createdAt: string;
  package: {
    id: string;
    name: string;
    slug: string;
    packageType: string;
    ptSessionsIncluded: number;
    includesGroupClasses: boolean;
    isActive: boolean;
  };
}

const pkgTypeVi = (t: string) => {
  const m: Record<string, string> = {
    DAY_PASS: "Vé ngày",
    MONTHLY: "Tháng",
    QUARTERLY: "3 tháng",
    SEMI_ANNUAL: "6 tháng",
    ANNUAL: "Năm",
    PT_PACKAGE: "Gói PT",
    GROUP_CLASS_PACKAGE: "Lớp nhóm",
    CUSTOM: "Tuỳ chỉnh",
  };
  return m[t] ?? t;
};

export function TrainerPackagesPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PkgRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<PkgRow[]>("/package-trainer-assignments/mine");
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

  const columns: ColumnsType<PkgRow> = [
    {
      title: "Gói tập",
      key: "p",
      render: (_, r) => (
        <div>
          <div className="font-medium">{r.package.name}</div>
          <Typography.Text type="secondary" className="text-xs">
            Loại: {pkgTypeVi(r.package.packageType)} · PT: {r.package.ptSessionsIncluded} buổi
            {r.package.includesGroupClasses ? " · Có lớp nhóm" : ""}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: "Trạng thái gói",
      width: 140,
      render: (_, r) =>
        r.package.isActive ? <Tag color="success">Đang mở bán</Tag> : <Tag>Tạm dừng</Tag>,
    },
    {
      title: "Gán từ",
      dataIndex: "createdAt",
      width: 180,
      render: (t: string) => new Date(t).toLocaleDateString("vi-VN"),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Gói được phân công"
        description="Các gói tập mà quản trị viên đã gán bạn phụ trách (theo đặc tả phân công HLV)."
      />
      <Card className="!rounded-2xl border-slate-100">
        <Typography.Paragraph type="secondary" className="!mb-4 !text-sm">
          <GiftOutlined className="mr-1 text-emerald-600" />
          Hội viên đăng ký các gói này có thể liên hệ bạn theo quy định phòng tập.{" "}
          <Link to="/packages" className="text-brand-600">
            Xem chi tiết gói công khai
          </Link>
        </Typography.Paragraph>
        <Typography.Paragraph type="secondary" className="!mb-4 !text-sm">
          Với gói có <strong>lớp nhóm</strong>, bạn có thể <strong>tạo / sửa / hủy buổi học</strong> cho các môn thuộc
          phạm vi gói (admin cấu hình môn trên từng gói). Mở trang lớp nhóm để thao tác.
        </Typography.Paragraph>
        <div className="mb-4">
          <Button type="primary" icon={<CalendarOutlined />} onClick={() => navigate("/trainer/group-classes")}>
            Quản lý lịch lớp nhóm
          </Button>
        </div>
        <Table<PkgRow>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={false}
          locale={{ emptyText: "Chưa có gói nào được gán cho bạn" }}
        />
      </Card>
    </div>
  );
}
