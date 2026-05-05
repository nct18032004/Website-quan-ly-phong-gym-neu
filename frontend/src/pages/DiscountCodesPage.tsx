import { Table, Typography, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated } from "@/api/client";
import type { ColumnsType } from "antd/es/table";

interface CodeRow {
  id: string;
  code: string;
  isPercent: boolean;
  value: unknown;
  usedCount: number;
  maxUses?: number | null;
  validFrom: string;
  validTo: string;
  isActive: boolean;
}

export function DiscountCodesPage() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<CodeRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<CodeRow>("/discount-codes", { page, limit });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: ColumnsType<CodeRow> = [
    { title: "Mã", dataIndex: "code", render: (c: string) => <Tag color="blue">{c}</Tag> },
    {
      title: "Giảm",
      key: "v",
      render: (_, r) =>
        r.isPercent ? `${r.value}%` : `${Number(r.value).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "Đã dùng",
      key: "u",
      render: (_, r) => `${r.usedCount}${r.maxUses != null ? ` / ${r.maxUses}` : ""}`,
    },
    {
      title: "Hiệu lực",
      key: "d",
      render: (_, r) =>
        `${dayjs(r.validFrom).format("DD/MM/YYYY")} → ${dayjs(r.validTo).format("DD/MM/YYYY")}`,
    },
    {
      title: "Hoạt động",
      dataIndex: "isActive",
      render: (v: boolean) => (v ? <Tag color="green">Có</Tag> : <Tag>Không</Tag>),
    },
  ];

  return (
    <div>
      <Typography.Title level={4} className="!mb-4 !mt-0">
        Mã giảm giá
      </Typography.Title>
      <Table<CodeRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{
          current: page,
          pageSize: limit,
          total,
          showSizeChanger: false,
          onChange: (p) => setPage(p),
        }}
      />
    </div>
  );
}
