import { LoginOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, Modal, Select, Table, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { CrudToolbar } from "@/components/admin/CrudToolbar";
import { PageHeader } from "@/components/layout/PageHeader";
import { checkInSourceLabel } from "@/lib/checkInLabels";
import { getErrorMessage } from "@/lib/error";
import type { ColumnsType } from "antd/es/table";

interface CheckInRow {
  id: string;
  checkedInAt: string;
  checkedOutAt?: string | null;
  source: string;
  member: { id: string; memberCode: string; user: { fullName: string } };
}

interface MemberOpt {
  id: string;
  memberCode: string;
  user: { fullName: string };
}

export function AdminCheckInsPage() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<CheckInRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [members, setMembers] = useState<MemberOpt[]>([]);
  const [loadingOpt, setLoadingOpt] = useState(false);
  const [form] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<CheckInRow>("/check-ins", {
        page,
        limit: pageSize,
        search: search || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openModal = async () => {
    setOpen(true);
    setLoadingOpt(true);
    try {
      const m = await apiGetPaginated<MemberOpt>("/members", { limit: 300 });
      setMembers(m.data);
    } finally {
      setLoadingOpt(false);
    }
  };

  const columns: ColumnsType<CheckInRow> = [
    { title: "Mã HV", key: "code", width: 100, render: (_, r) => r.member.memberCode },
    { title: "Họ tên", key: "name", ellipsis: true, render: (_, r) => r.member.user.fullName },
    {
      title: "Vào",
      key: "in",
      width: 130,
      render: (_, r) => dayjs(r.checkedInAt).format("DD/MM/YY HH:mm"),
    },
    {
      title: "Ra",
      key: "out",
      width: 130,
      responsive: ["md"],
      render: (_, r) =>
        r.checkedOutAt ? dayjs(r.checkedOutAt).format("DD/MM/YY HH:mm") : "—",
    },
    {
      title: "Nguồn",
      dataIndex: "source",
      width: 160,
      render: (s: string) => <Tag>{checkInSourceLabel(s)}</Tag>,
    },
    {
      title: "",
      key: "outBtn",
      width: 110,
      fixed: "right",
      render: (_, r) =>
        !r.checkedOutAt ? (
          <Button
            size="small"
            onClick={async () => {
              try {
                await apiPatch(`/check-ins/${r.id}/checkout`, {});
                message.success("Đã check-out");
                fetchData();
              } catch (e) {
                message.error(getErrorMessage(e));
              }
            }}
          >
            Check-out
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Check-in (Admin)"
        description="Ghi nhận tại quầy (quầy lễ tân). Hội viên tự xác nhận đến tập dùng trang Check-in phòng gym; lớp nhóm / PT qua luồng HLV."
        extra={
          <Button type="primary" icon={<LoginOutlined />} onClick={openModal}>
            Check-in HV
          </Button>
        }
      />
      <div className="mb-3">
        <CrudToolbar
          placeholder="Tìm tên hoặc mã HV..."
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          onSearch={(v) => {
            setPage(1);
            setSearch(v);
          }}
          showAdd={false}
        />
      </div>

      <Table<CheckInRow>
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 800 }}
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
        title="Check-in tại quầy"
        open={open}
        onCancel={() => setOpen(false)}
        okText="Check-in"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={440}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v: { memberId: string; note?: string }) => {
            setSubmitting(true);
            try {
              await apiPost("/check-ins", {
                memberId: v.memberId,
                note: v.note?.trim() || undefined,
              });
              message.success("Check-in thành công");
              setOpen(false);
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
              loading={loadingOpt}
              options={members.map((m) => ({
                value: m.id,
                label: `${m.memberCode} — ${m.user.fullName}`,
              }))}
            />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú (tuỳ chọn)">
            <Input.TextArea rows={2} maxLength={255} showCount placeholder="Ví dụ: vé ngày, gói tháng…" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
