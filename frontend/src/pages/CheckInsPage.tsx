import { Table, Typography, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated } from "@/api/client";
import { checkInSourceLabel } from "@/lib/checkInLabels";
import type { ColumnsType } from "antd/es/table";

interface CheckInRow {
  id: string;
  checkedInAt: string;
  checkedOutAt?: string | null;
  source: string;
  member: { memberCode: string; user: { fullName: string } };
}

export function CheckInsPage() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<CheckInRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<CheckInRow>("/check-ins", { page, limit });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: ColumnsType<CheckInRow> = [
    { title: "Mã HV", key: "code", render: (_, r) => r.member.memberCode },
    { title: "Họ tên", key: "name", render: (_, r) => r.member.user.fullName },
    {
      title: "Vào",
      key: "in",
      render: (_, r) => dayjs(r.checkedInAt).format("DD/MM/YYYY HH:mm"),
    },
    {
      title: "Ra",
      key: "out",
      render: (_, r) =>
        r.checkedOutAt ? dayjs(r.checkedOutAt).format("DD/MM/YYYY HH:mm") : "—",
    },
    {
      title: "Nguồn",
      dataIndex: "source",
      render: (s: string) => <Tag>{checkInSourceLabel(s)}</Tag>,
    },
  ];

  return (
    <div>
      <Typography.Title level={4} className="!mb-2 !mt-0">
        Lịch sử check-in
      </Typography.Title>
      <Typography.Paragraph type="secondary" className="!mb-4">
        Nguồn: quầy lễ tân, hội viên xác nhận trên app, hoặc sau khi HLV duyệt PT — không dùng quẹt thẻ/QR.
      </Typography.Paragraph>
      <Table<CheckInRow>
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
