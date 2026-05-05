import { App, Card, Select, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";

interface PayrollRow {
  id: string;
  periodYear: number;
  periodMonth: number;
  totalSessions: number;
  grossAmount: unknown;
  notes?: string | null;
}

export function TrainerPayrollPage() {
  const { message } = App.useApp();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<PayrollRow>("/trainer-payroll", {
        page,
        limit,
        year,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [message, page, year]);

  useEffect(() => {
    void load();
  }, [load]);

  const yearOptions = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i).map((y) => ({
    value: y,
    label: String(y),
  }));

  const columns: ColumnsType<PayrollRow> = [
    {
      title: "Kỳ",
      key: "p",
      render: (_, r) => (
        <span className="font-medium">
          Tháng {r.periodMonth}/{r.periodYear}
        </span>
      ),
    },
    {
      title: "Buổi tính lương",
      dataIndex: "totalSessions",
      width: 140,
    },
    {
      title: "Tổng (VNĐ)",
      key: "g",
      render: (_, r) => Number(r.grossAmount).toLocaleString("vi-VN"),
    },
    {
      title: "Ghi chú",
      dataIndex: "notes",
      ellipsis: true,
      render: (t: string | null | undefined) => t?.trim() || "—",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Lương & hoa hồng"
        description="Theo từng tháng do quản trị ghi nhận — bạn chỉ xem, không chỉnh sửa."
      />
      <Card className="!rounded-2xl border-slate-100">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Typography.Text>Năm:</Typography.Text>
          <Select value={year} onChange={(v) => { setPage(1); setYear(v); }} options={yearOptions} style={{ width: 120 }} />
        </div>
        <Table<PayrollRow>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            onChange: (p) => setPage(p),
          }}
          locale={{ emptyText: "Chưa có dữ liệu lương cho năm đã chọn" }}
        />
      </Card>
    </div>
  );
}
