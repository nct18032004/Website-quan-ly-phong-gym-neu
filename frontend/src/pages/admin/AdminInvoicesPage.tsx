import { DollarOutlined } from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Form,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useMemo, useState, type Key } from "react";
import { apiGetPaginated, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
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
  member: { id: string; memberCode: string; user: { fullName: string } };
}

interface MemberOpt {
  id: string;
  memberCode: string;
  user: { fullName: string };
}

const statusColor: Record<string, string> = {
  PAID: "success",
  PENDING: "warning",
  PARTIAL: "processing",
  DRAFT: "default",
  CANCELLED: "error",
  REFUNDED: "purple",
};

const STATUSES = ["", "PENDING", "PAID", "DRAFT", "CANCELLED", "REFUNDED"] as const;

export function AdminInvoicesPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState<string>("");
  const [payRow, setPayRow] = useState<InvoiceRow | null>(null);
  const [paying, setPaying] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [members, setMembers] = useState<MemberOpt[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [form] = Form.useForm();
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [bulkPayOpen, setBulkPayOpen] = useState(false);
  const [bulkPaying, setBulkPaying] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<InvoiceRow>("/invoices", {
        page,
        limit: pageSize,
        search: search || undefined,
        status: status || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setSelectedRowKeys([]);
  }, [page, pageSize, search, status]);

  const selectedPendingRows = useMemo(
    () => rows.filter((r) => selectedRowKeys.includes(r.id) && r.status === "PENDING"),
    [rows, selectedRowKeys]
  );

  const openCreate = async () => {
    setCreateOpen(true);
    setLoadingMembers(true);
    try {
      const m = await apiGetPaginated<MemberOpt>("/members", { limit: 300 });
      setMembers(m.data);
    } finally {
      setLoadingMembers(false);
    }
  };

  const columns: ColumnsType<InvoiceRow> = [
    { title: "Số HĐ", dataIndex: "invoiceNumber", width: 140, ellipsis: true },
    { title: "Hội viên", key: "m", ellipsis: true, render: (_, r) => r.member.user.fullName },
    { title: "Mã HV", width: 100, responsive: ["md"], render: (_, r) => r.member.memberCode },
    {
      title: "Tổng",
      key: "tot",
      width: 120,
      render: (_, r) => `${Number(r.totalAmount).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 110,
      render: (s: string) => (
        <Tag color={statusColor[s] ?? "default"}>{invoiceStatusLabelVi(s)}</Tag>
      ),
    },
    {
      title: "Ngày",
      key: "dt",
      width: 140,
      responsive: ["md"],
      render: (_, r) => dayjs(r.createdAt).format("DD/MM/YY HH:mm"),
    },
    {
      title: "",
      key: "act",
      width: 120,
      fixed: "right",
      render: (_, r) =>
        r.status === "PENDING" ? (
          <Button type="primary" size="small" icon={<DollarOutlined />} onClick={() => setPayRow(r)}>
            Thu tiền
          </Button>
        ) : null,
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: Key[]) => setSelectedRowKeys(keys),
    getCheckboxProps: (record: InvoiceRow) => ({
      disabled: record.status !== "PENDING",
    }),
    selections: [Table.SELECTION_ALL, Table.SELECTION_INVERT, Table.SELECTION_NONE],
  };

  const runBulkCash = async (): Promise<void> => {
    if (selectedPendingRows.length === 0) return;
    setBulkPaying(true);
    let ok = 0;
    let fail = 0;
    const errLines: string[] = [];
    try {
      for (const r of selectedPendingRows) {
        try {
          await apiPost("/payments/cash", {
            invoiceId: r.id,
            amount: Number(r.totalAmount),
          });
          ok += 1;
        } catch (e) {
          fail += 1;
          errLines.push(`${r.invoiceNumber}: ${getErrorMessage(e)}`);
        }
      }
      setBulkPayOpen(false);
      setSelectedRowKeys([]);
      fetchData();
      if (fail === 0) {
        message.success(`Đã ghi nhận thanh toán tiền mặt cho ${ok} hóa đơn.`);
      } else {
        message.warning(
          `Thành công ${ok}, lỗi ${fail}. ${errLines.slice(0, 2).join(" ")}${errLines.length > 2 ? "…" : ""}`
        );
      }
    } finally {
      setBulkPaying(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Hóa đơn (Admin)"
        description="Tìm theo số HĐ, tên hoặc mã hội viên — thêm hóa đơn cho hội viên đến quầy, thu tiền mặt từng đơn hoặc chọn nhiều đơn chờ thanh toán."
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <CrudToolbar
          placeholder="Tìm số HĐ, tên, mã HV..."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          onSearch={(v) => {
            setPage(1);
            setSearch(v);
          }}
          showAdd
          addLabel="Thêm hóa đơn tại quầy"
          onAdd={openCreate}
          extra={
            <Space wrap>
              <Select
                allowClear
                placeholder="Trạng thái"
                className="min-w-[140px]"
                size="large"
                value={status || undefined}
                onChange={(v) => {
                  setPage(1);
                  setStatus(v ?? "");
                }}
                options={STATUSES.filter(Boolean).map((s) => ({ value: s, label: invoiceStatusLabelVi(s) }))}
              />
              <Button
                type="primary"
                size="large"
                icon={<DollarOutlined />}
                disabled={selectedPendingRows.length === 0}
                onClick={() => setBulkPayOpen(true)}
              >
                Thu tiền mặt hàng loạt
                {selectedPendingRows.length > 0 ? ` (${selectedPendingRows.length})` : ""}
              </Button>
            </Space>
          }
        />
      </div>

      {selectedRowKeys.length > 0 ? (
        <Alert
          type="info"
          showIcon
          className="mb-3"
          message={
            <span>
              Đã chọn <strong>{selectedRowKeys.length}</strong> dòng trên trang này — chỉ hóa đơn{" "}
              <strong>chờ thanh toán</strong> mới thu tiền mặt hàng loạt được (
              <strong>{selectedPendingRows.length}</strong> đơn).
            </span>
          }
        />
      ) : null}

      <Table<InvoiceRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        rowSelection={rowSelection}
        scroll={{ x: 900 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          onChange: (p, ps) => {
            setPage(p);
            setPageSize(ps || 10);
          },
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
            message.success("Đã ghi nhận thanh toán.");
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
              Số tiền:{" "}
              <strong>{Number(payRow.totalAmount).toLocaleString("vi-VN")} ₫</strong>
            </Typography.Text>
          </Space>
        )}
      </Modal>

      <Modal
        title="Thêm hóa đơn thanh toán tại quầy"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        okText="Tạo hóa đơn"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={520}
      >
        <Alert
          type="info"
          showIcon
          className="mb-4"
          message="Dùng khi hội viên đến phòng gym và yêu cầu thanh toán trực tiếp. Hóa đơn được tạo ở trạng thái chờ thanh toán; sau đó thu tiền mặt từng đơn hoặc chọn nhiều đơn để xử lý hàng loạt."
        />
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v: { memberId: string; subtotal: number; discountAmount?: number }) => {
            setSubmitting(true);
            try {
              await apiPost("/invoices", {
                memberId: v.memberId,
                subtotal: v.subtotal,
                discountAmount: v.discountAmount ?? 0,
              });
              message.success("Đã tạo hóa đơn chờ thanh toán");
              setCreateOpen(false);
              form.resetFields();
              fetchData();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <Form.Item name="memberId" label="Hội viên" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              loading={loadingMembers}
              options={members.map((m) => ({
                value: m.id,
                label: `${m.memberCode} — ${m.user.fullName}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="subtotal" label="Tạm tính (₫)" rules={[{ required: true }]}>
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="discountAmount" label="Giảm giá (₫)">
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Thu tiền mặt hàng loạt"
        open={bulkPayOpen}
        onCancel={() => setBulkPayOpen(false)}
        okText="Xác nhận thu tiền"
        confirmLoading={bulkPaying}
        onOk={() => runBulkCash()}
        width={640}
      >
        <Typography.Paragraph type="secondary" className="!mb-3">
          Ghi nhận thanh toán tiền mặt đủ số tiền trên từng hóa đơn (giống thao tác &quot;Thu tiền&quot; từng dòng).
        </Typography.Paragraph>
        <Table<InvoiceRow>
          size="small"
          pagination={false}
          rowKey="id"
          dataSource={selectedPendingRows}
          columns={[
            { title: "Số HĐ", dataIndex: "invoiceNumber", ellipsis: true },
            { title: "Hội viên", key: "m", ellipsis: true, render: (_, r) => r.member.user.fullName },
            {
              title: "Số tiền",
              key: "amt",
              width: 140,
              render: (_, r) => `${Number(r.totalAmount).toLocaleString("vi-VN")} ₫`,
            },
          ]}
        />
      </Modal>
    </div>
  );
}
