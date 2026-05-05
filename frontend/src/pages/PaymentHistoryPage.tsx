import { Typography } from "antd";
import Table from "antd/es/table";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { paymentMethodLabelVi, paymentStatusLabelVi } from "@/lib/statusLabels";
import dayjs from "dayjs";

interface PaymentRow {
  id: string;
  amount: unknown;
  method: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
  invoice: {
    id: string;
    invoiceNumber: string;
    totalAmount: unknown;
    status: string;
  };
}

export function PaymentHistoryPage() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await apiGetPaginated<PaymentRow>("/payments/me", { page, limit: 20 });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (e) {
      setErr(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const columns: ColumnsType<PaymentRow> = [
    { title: "Mã HĐ", dataIndex: ["invoice", "invoiceNumber"], key: "inv" },
    {
      title: "Số tiền",
      key: "amt",
      render: (_, r) => Number(r.amount).toLocaleString("vi-VN") + " đ",
    },
    {
      title: "Phương thức",
      dataIndex: "method",
      key: "m",
      render: (m: string) => paymentMethodLabelVi(m),
    },
    {
      title: "TT thanh toán",
      dataIndex: "status",
      key: "st",
      render: (s: string) => paymentStatusLabelVi(s),
    },
    {
      title: "Ngày thanh toán",
      key: "p",
      render: (_, r) => (r.paidAt ? dayjs(r.paidAt).format("DD/MM/YYYY HH:mm") : "—"),
    },
  ];

  return (
    <div>
      <PageHeader title="Lịch sử thanh toán (LSTT)" description="Các giao dịch liên quan hóa đơn của bạn." />
      {err && (
        <Typography.Text type="danger" className="mb-4 block">
          {err}
        </Typography.Text>
      )}
      <Table<PaymentRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page,
          pageSize: 20,
          total,
          onChange: (p) => setPage(p),
        }}
      />
    </div>
  );
}
