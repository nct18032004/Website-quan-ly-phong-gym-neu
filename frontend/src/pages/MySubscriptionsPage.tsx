import { GiftOutlined, ScheduleOutlined } from "@ant-design/icons";
import { App, Button, Card, Grid, Space, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiGetPaginated } from "@/api/client";
import { PayInvoiceActions } from "@/components/member/PayInvoiceActions";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { effectiveSubscriptionStatus, subscriptionStatusLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface SubRow {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  package: { id: string; name: string; price: unknown };
  discountCode?: { code: string } | null;
  pendingInvoice?: {
    id: string;
    invoiceNumber: string;
    totalAmount: unknown;
    status: string;
  } | null;
}

export function MySubscriptionsPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SubRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<SubRow>("/subscriptions/me", { page, limit });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [page, limit, message]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: ColumnsType<SubRow> = [
    { title: "Gói", key: "p", render: (_, r) => r.package.name },
    {
      title: "Bắt đầu",
      key: "s",
      width: 120,
      render: (_, r) => dayjs(r.startDate).format("DD/MM/YYYY"),
    },
    {
      title: "Kết thúc",
      key: "e",
      width: 120,
      render: (_, r) => dayjs(r.endDate).format("DD/MM/YYYY"),
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 140,
      render: (_, r) => <Tag>{subscriptionStatusLabelVi(effectiveSubscriptionStatus(r.status, r.endDate))}</Tag>,
    },
    {
      title: "Giảm giá",
      key: "dc",
      width: 110,
      responsive: ["md"],
      render: (_, r) => r.discountCode?.code ?? "—",
    },
    {
      title: "Chi tiết gói",
      key: "pkg",
      width: 130,
      responsive: ["sm"],
      render: (_, r) => (
        <Link to={`/packages?detailPackage=${encodeURIComponent(r.package.id)}`} className="text-brand-600">
          Xem chi tiết
        </Link>
      ),
    },
    {
      title: "Thanh toán",
      key: "pay",
      width: 220,
      fixed: isMobile ? undefined : "right",
      render: (_, r) => {
        if (r.status !== "PENDING_PAYMENT") return <span className="text-slate-400">—</span>;
        if (r.pendingInvoice?.id) {
          return (
            <PayInvoiceActions
              invoiceId={r.pendingInvoice.id}
              size="small"
              onSuccess={() => void fetchData()}
            />
          );
        }
        return (
          <Link to="/account" className="text-brand-600">
            Hóa đơn tại Tài khoản
          </Link>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Gói đăng ký của tôi"
        description="Theo dõi các gói đã đăng ký, trạng thái và thời hạn."
        extra={
          <Button type="primary" icon={<GiftOutlined />} onClick={() => navigate("/packages")}>
            Đăng ký gói mới
          </Button>
        }
      />

      <Space wrap className="mb-4">
        <Button icon={<ScheduleOutlined />} onClick={() => navigate("/my-schedule")}>
          Lịch tập (lớp & PT)
        </Button>
        <Button type="default" onClick={() => navigate("/my-schedule?section=classes")}>
          Danh sách lớp nhóm
        </Button>
      </Space>

      <Card className="!rounded-2xl border-slate-100 shadow-sm">
        <Typography.Paragraph type="secondary" className="!mb-4 !text-sm">
          Bạn có thể giữ <strong>nhiều gói khác nhau</strong> cùng lúc; hệ thống không cho đăng ký{" "}
          <strong>trùng cùng một gói</strong> khi gói đó còn hiệu lực hoặc đang chờ thanh toán — chi tiết
          từng gói xem tại{" "}
          <Link to="/packages" className="text-brand-600">
            Gói tập
          </Link>
          .
        </Typography.Paragraph>
        <Typography.Paragraph type="secondary" className="!mb-4 !text-sm">
          Gói <strong>chờ thanh toán</strong>: dùng cột &quot;Thanh toán&quot; (VNPAY) hoặc{" "}
          <Link to="/account" className="text-brand-600">
            Tài khoản
          </Link>{" "}
          nếu cần xem lại hóa đơn.
        </Typography.Paragraph>
        <Table<SubRow>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          scroll={{ x: 980 }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: false,
            onChange: (p) => setPage(p),
          }}
        />
      </Card>
    </div>
  );
}
