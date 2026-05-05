import { DollarOutlined } from "@ant-design/icons";
import { App, Button, Modal, Space, Table, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated, apiPost } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { getErrorMessage } from "@/lib/error";
import { invoiceStatusLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: unknown;
  createdAt: string;
  member: { memberCode: string; user: { fullName: string } };
}

const statusColor: Record<string, string> = {
  PAID: "success",
  PENDING: "warning",
  PARTIAL: "processing",
  DRAFT: "default",
  CANCELLED: "error",
  REFUNDED: "purple",
};

export function InvoicesPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [payRow, setPayRow] = useState<InvoiceRow | null>(null);
  const [paying, setPaying] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<InvoiceRow>("/invoices", { page, limit });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns: ColumnsType<InvoiceRow> = [
    { title: "Số HĐ", dataIndex: "invoiceNumber", width: 200 },
    { title: "Hội viên", key: "m", render: (_, r) => r.member.user.fullName },
    { title: "Mã HV", key: "c", render: (_, r) => r.member.memberCode },
    {
      title: "Tổng tiền",
      key: "tot",
      render: (_, r) => `${Number(r.totalAmount).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      render: (s: string) => (
        <Tag color={statusColor[s] ?? "default"}>{invoiceStatusLabelVi(s)}</Tag>
      ),
    },
    {
      title: "Ngày tạo",
      key: "dt",
      render: (_, r) => dayjs(r.createdAt).format("DD/MM/YYYY HH:mm"),
    },
    {
      title: "",
      key: "act",
      width: 120,
      render: (_, r) =>
        r.status === "PENDING" ? (
          <Button type="primary" size="small" icon={<DollarOutlined />} onClick={() => setPayRow(r)}>
            Thu tiền mặt
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Hóa đơn"
        description="Theo dõi hóa đơn và ghi nhận thanh toán tiền mặt tại quầy."
      />
      <Table<InvoiceRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 900 }}
        pagination={{
          current: page,
          pageSize: limit,
          total,
          showSizeChanger: false,
          onChange: (p) => setPage(p),
        }}
      />

      <Modal
        title="Thanh toán tiền mặt"
        open={!!payRow}
        onCancel={() => setPayRow(null)}
        okText="Xác nhận"
        confirmLoading={paying}
        onOk={async () => {
          if (!payRow) return;
          setPaying(true);
          try {
            await apiPost("/payments/cash", {
              invoiceId: payRow.id,
              amount: Number(payRow.totalAmount),
            });
            message.success("Đã ghi nhận thanh toán — gói đăng ký được kích hoạt (nếu có).");
            setPayRow(null);
            fetchData();
          } catch (e) {
            message.error(getErrorMessage(e));
          } finally {
            setPaying(false);
          }
        }}
      >
        {payRow && (
          <Space direction="vertical" className="w-full">
            <Typography.Text>
              Hóa đơn <strong>{payRow.invoiceNumber}</strong>
            </Typography.Text>
            <Typography.Text type="secondary">
              Số tiền cần thu:{" "}
              <strong>{Number(payRow.totalAmount).toLocaleString("vi-VN")} ₫</strong>
            </Typography.Text>
          </Space>
        )}
      </Modal>
    </div>
  );
}
