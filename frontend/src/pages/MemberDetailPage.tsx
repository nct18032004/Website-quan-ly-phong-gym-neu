import {
  ArrowLeftOutlined,
  DollarOutlined,
  EditOutlined,
  LoginOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { apiGet, apiGetPaginated, apiPatch, apiPost } from "@/api/client";
import { PageHeader } from "@/components/layout/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { checkInSourceLabel } from "@/lib/checkInLabels";
import { getErrorMessage } from "@/lib/error";
import { effectiveSubscriptionStatus, invoiceStatusLabelVi, subscriptionStatusLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface MemberDetail {
  id: string;
  memberCode: string;
  idCard?: string | null;
  address?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  notes?: string | null;
  cardPhotoUrl?: string | null;
  createdAt?: string;
  user: {
    email: string;
    fullName: string;
    phone?: string | null;
    isActive: boolean;
  };
}

interface SubRow {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  package: { name: string; price: unknown };
}

interface PkgOpt {
  id: string;
  name: string;
  price: unknown;
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: unknown;
  createdAt: string;
}

interface CheckInRow {
  id: string;
  checkedInAt: string;
  checkedOutAt?: string | null;
  source: string;
  note?: string | null;
}

function genderLabelVi(g: string | null | undefined) {
  if (!g) return "—";
  const m: Record<string, string> = { MALE: "Nam", FEMALE: "Nữ", OTHER: "Khác" };
  return m[g] ?? g;
}

const invStatusColor: Record<string, string> = {
  PAID: "success",
  PENDING: "warning",
  PARTIAL: "processing",
  DRAFT: "default",
  CANCELLED: "error",
  REFUNDED: "purple",
};

export function MemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { message } = App.useApp();
  const { canAccessStaff } = useAuth();
  const membersListPath = location.pathname.startsWith("/admin") ? "/admin/members" : "/members";
  const [member, setMember] = useState<MemberDetail | null>(null);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [checkIns, setCheckIns] = useState<CheckInRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [ciOpen, setCiOpen] = useState(false);
  const [ciNote, setCiNote] = useState("");
  const [ciSubmit, setCiSubmit] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [pkgLoading, setPkgLoading] = useState(false);
  const [packages, setPackages] = useState<PkgOpt[]>([]);
  const [subSubmit, setSubSubmit] = useState(false);
  const [editSubmit, setEditSubmit] = useState(false);
  const [payRow, setPayRow] = useState<InvoiceRow | null>(null);
  const [paying, setPaying] = useState(false);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const m = await apiGet<MemberDetail>(`/members/${id}`);
      setMember(m);
      const s = await apiGetPaginated<SubRow>(`/subscriptions/member/${id}`, { limit: 50 });
      setSubs(s.data);
      if (canAccessStaff) {
        const [invRes, ciRes] = await Promise.all([
          apiGetPaginated<InvoiceRow>("/invoices", { memberId: id, limit: 50 }),
          apiGetPaginated<CheckInRow>("/check-ins", { memberId: id, limit: 30 }),
        ]);
        setInvoices(invRes.data);
        setCheckIns(ciRes.data);
      } else {
        setInvoices([]);
        setCheckIns([]);
      }
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id, message, canAccessStaff]);

  useEffect(() => {
    load();
  }, [load]);

  const openSubscribe = async () => {
    setSubOpen(true);
    setPkgLoading(true);
    try {
      const res = await apiGetPaginated<PkgOpt>("/membership-packages", {
        limit: 100,
        activeOnly: true,
      });
      setPackages(res.data);
    } finally {
      setPkgLoading(false);
    }
  };

  const openEdit = () => {
    if (!member) return;
    editForm.setFieldsValue({
      fullName: member.user.fullName,
      phone: member.user.phone ?? "",
      newPassword: "",
      isActive: member.user.isActive,
      idCard: member.idCard ?? "",
      gender: member.gender ?? undefined,
      address: member.address ?? "",
      dateOfBirth: member.dateOfBirth ? dayjs(member.dateOfBirth) : undefined,
      notes: member.notes ?? "",
    });
    setEditOpen(true);
  };

  const subCols: ColumnsType<SubRow> = [
    { title: "Gói", key: "p", render: (_, r) => r.package.name },
    {
      title: "Bắt đầu",
      render: (_, r) => dayjs(r.startDate).format("DD/MM/YYYY"),
    },
    {
      title: "Kết thúc",
      render: (_, r) => dayjs(r.endDate).format("DD/MM/YYYY"),
    },
    {
      title: "TT",
      dataIndex: "status",
      render: (_, r) => <Tag>{subscriptionStatusLabelVi(effectiveSubscriptionStatus(r.status, r.endDate))}</Tag>,
    },
  ];

  const ciCols: ColumnsType<CheckInRow> = [
    {
      title: "Vào",
      key: "in",
      width: 140,
      render: (_, r) => dayjs(r.checkedInAt).format("DD/MM/YYYY HH:mm"),
    },
    {
      title: "Ra",
      key: "out",
      width: 130,
      render: (_, r) =>
        r.checkedOutAt ? dayjs(r.checkedOutAt).format("DD/MM/YYYY HH:mm") : "—",
    },
    {
      title: "Nguồn",
      dataIndex: "source",
      width: 140,
      render: (s: string) => <Tag>{checkInSourceLabel(s)}</Tag>,
    },
    { title: "Ghi chú", dataIndex: "note", ellipsis: true, render: (n) => n ?? "—" },
  ];

  const invCols: ColumnsType<InvoiceRow> = [
    { title: "Số HĐ", dataIndex: "invoiceNumber", ellipsis: true, width: 140 },
    {
      title: "Tổng",
      key: "tot",
      width: 130,
      render: (_, r) => `${Number(r.totalAmount).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 130,
      render: (s: string) => (
        <Tag color={invStatusColor[s] ?? "default"}>{invoiceStatusLabelVi(s)}</Tag>
      ),
    },
    {
      title: "Ngày",
      key: "dt",
      width: 120,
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
            Thu tiền mặt
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <div className="mb-4">
        <Link to={membersListPath}>
          <Button type="link" icon={<ArrowLeftOutlined />} className="!px-0">
            Quay lại danh sách
          </Button>
        </Link>
      </div>
      <PageHeader
        title={member?.user.fullName ?? "…"}
        description={member ? `Mã thẻ: ${member.memberCode}` : undefined}
        extra={
          <Space wrap>
            {canAccessStaff ? (
              <>
                <Button icon={<LoginOutlined />} onClick={() => setCiOpen(true)}>
                  Check-in tại quầy
                </Button>
                <Button icon={<EditOutlined />} onClick={openEdit}>
                  Sửa hồ sơ
                </Button>
              </>
            ) : null}
            <Button type="primary" icon={<PlusOutlined />} onClick={openSubscribe}>
              Đăng ký gói
            </Button>
          </Space>
        }
      />

      {member && member.cardPhotoUrl && member.cardPhotoUrl.length > 8 ? (
        <div className="mb-6">
          <Typography.Text type="secondary" className="mb-2 block text-sm">
            Ảnh thẻ / CCCD (lưu trên hồ sơ)
          </Typography.Text>
          <img
            src={member.cardPhotoUrl}
            alt=""
            className="max-h-48 max-w-md rounded-lg border border-slate-200 object-contain"
          />
        </div>
      ) : null}

      {member && (
        <Descriptions bordered column={{ xs: 1, md: 2 }} size="small" className="mb-8">
          <Descriptions.Item label="Email">{member.user.email}</Descriptions.Item>
          <Descriptions.Item label="Tài khoản">
            {member.user.isActive ? <Tag color="success">Hoạt động</Tag> : <Tag>Đã khóa</Tag>}
          </Descriptions.Item>
          {member.createdAt ? (
            <Descriptions.Item label="Ngày tham gia">
              {dayjs(member.createdAt).format("DD/MM/YYYY")}
            </Descriptions.Item>
          ) : null}
          <Descriptions.Item label="SĐT">{member.user.phone ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="Ngày sinh">
            {member.dateOfBirth ? dayjs(member.dateOfBirth).format("DD/MM/YYYY") : "—"}
          </Descriptions.Item>
          <Descriptions.Item label="CCCD">{member.idCard ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="Giới tính">{genderLabelVi(member.gender)}</Descriptions.Item>
          <Descriptions.Item label="Địa chỉ" span={2}>
            {member.address ?? "—"}
          </Descriptions.Item>
          {member.notes ? (
            <Descriptions.Item label="Ghi chú nội bộ" span={2}>
              {member.notes}
            </Descriptions.Item>
          ) : null}
        </Descriptions>
      )}

      {canAccessStaff ? (
        <>
          <Typography.Title level={5}>Lịch sử check-in</Typography.Title>
          <Typography.Paragraph type="secondary" className="!text-sm">
            Các lần vào phòng (quầy, tự xác nhận app, sau duyệt PT…).
          </Typography.Paragraph>
          <Table<CheckInRow>
            rowKey="id"
            loading={loading}
            columns={ciCols}
            dataSource={checkIns}
            pagination={false}
            locale={{ emptyText: "Chưa có lượt check-in" }}
            className="mb-8"
            size="small"
          />

          <Typography.Title level={5}>Hóa đơn</Typography.Title>
          <Typography.Paragraph type="secondary" className="!text-sm">
            Hóa đơn của hội viên — thu tiền mặt tại quầy khi trạng thái chờ thanh toán.
          </Typography.Paragraph>
          <Table<InvoiceRow>
            rowKey="id"
            loading={loading}
            columns={invCols}
            dataSource={invoices}
            scroll={{ x: 640 }}
            pagination={false}
            locale={{ emptyText: "Chưa có hóa đơn" }}
            className="mb-8"
          />
        </>
      ) : null}

      <Typography.Title level={5}>Lịch sử đăng ký</Typography.Title>
      <Table<SubRow>
        rowKey="id"
        loading={loading}
        columns={subCols}
        dataSource={subs}
        pagination={{ pageSize: 8, showSizeChanger: false, hideOnSinglePage: true }}
        locale={{ emptyText: "Chưa có đăng ký" }}
      />

      <Modal
        title="Đăng ký gói cho hội viên"
        open={subOpen}
        onCancel={() => setSubOpen(false)}
        okText="Tạo đăng ký & hóa đơn"
        confirmLoading={subSubmit}
        onOk={() => form.submit()}
        destroyOnClose
        width={520}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={async (v: { packageId: string; discountCode?: string }) => {
            if (!id) return;
            setSubSubmit(true);
            try {
              const res = await apiPost<{
                subscription: { id: string };
                invoice: { id: string; totalAmount: unknown };
              }>("/subscriptions", {
                memberId: id,
                packageId: v.packageId,
                discountCode: v.discountCode?.trim() || undefined,
              });
              message.success(
                `Đã tạo đăng ký. Hóa đơn ${Number(res.invoice.totalAmount).toLocaleString("vi-VN")} ₫ — thanh toán trong bảng Hóa đơn phía trên hoặc mục Hóa đơn.`
              );
              setSubOpen(false);
              form.resetFields();
              await load();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSubSubmit(false);
            }
          }}
        >
          <Form.Item name="packageId" label="Gói tập" rules={[{ required: true }]}>
            <Select
              loading={pkgLoading}
              placeholder="Chọn gói"
              options={packages.map((p) => ({
                value: p.id,
                label: `${p.name} — ${Number(p.price).toLocaleString("vi-VN")} ₫`,
              }))}
            />
          </Form.Item>
          <Form.Item name="discountCode" label="Mã giảm giá (tuỳ chọn)">
            <Input placeholder="VD: SUMMER2026" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Sửa hồ sơ hội viên"
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        okText="Lưu"
        confirmLoading={editSubmit}
        onOk={() => editForm.submit()}
        destroyOnClose
        width={560}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={async (v: {
            fullName: string;
            phone?: string;
            newPassword?: string;
            isActive: boolean;
            idCard?: string;
            gender?: string;
            address?: string;
            dateOfBirth?: dayjs.Dayjs;
            notes?: string;
          }) => {
            if (!id) return;
            setEditSubmit(true);
            try {
              const pw = v.newPassword?.trim();
              const next = await apiPatch<MemberDetail>(`/members/${id}`, {
                fullName: v.fullName.trim(),
                phone: v.phone?.trim() || null,
                isActive: v.isActive,
                idCard: v.idCard?.trim() || null,
                gender: v.gender ?? null,
                address: v.address?.trim() || null,
                dateOfBirth: v.dateOfBirth ? v.dateOfBirth.format("YYYY-MM-DD") : null,
                notes: v.notes?.trim() || null,
                ...(pw ? { newPassword: pw } : {}),
              });
              setMember(next);
              message.success(pw ? "Đã cập nhật hồ sơ và mật khẩu đăng nhập" : "Đã cập nhật hồ sơ");
              setEditOpen(false);
              await load();
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setEditSubmit(false);
            }
          }}
        >
          <Typography.Text type="secondary" className="mb-2 block text-sm">
            Email đăng nhập không đổi tại đây.
          </Typography.Text>
          <Form.Item name="fullName" label="Họ tên" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="SĐT">
            <Input />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="Mật khẩu đăng nhập mới"
            rules={[
              {
                validator: async (_, val) => {
                  const s = String(val ?? "").trim();
                  if (s.length > 0 && s.length < 6) {
                    throw new Error("Tối thiểu 6 ký tự");
                  }
                },
              },
            ]}
          >
            <Input.Password autoComplete="new-password" placeholder="Để trống nếu không đổi" />
          </Form.Item>
          <Form.Item name="isActive" label="Tài khoản hoạt động" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="idCard" label="CCCD">
            <Input />
          </Form.Item>
          <Form.Item name="gender" label="Giới tính">
            <Select
              allowClear
              options={[
                { value: "MALE", label: "Nam" },
                { value: "FEMALE", label: "Nữ" },
                { value: "OTHER", label: "Khác" },
              ]}
            />
          </Form.Item>
          <Form.Item name="dateOfBirth" label="Ngày sinh">
            <DatePicker className="!w-full" format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="address" label="Địa chỉ">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="notes" label="Ghi chú nội bộ (chỉ nhân viên)">
            <Input.TextArea rows={2} placeholder="Ghi chú quầy lễ tân…" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Check-in tại quầy"
        open={ciOpen}
        onCancel={() => {
          setCiOpen(false);
          setCiNote("");
        }}
        okText="Ghi nhận"
        confirmLoading={ciSubmit}
        onOk={async () => {
          if (!id) return;
          setCiSubmit(true);
          try {
            await apiPost("/check-ins", { memberId: id, note: ciNote.trim() || undefined });
            message.success("Đã check-in");
            setCiOpen(false);
            setCiNote("");
            await load();
          } catch (e) {
            message.error(getErrorMessage(e));
          } finally {
            setCiSubmit(false);
          }
        }}
        destroyOnClose
      >
        <Typography.Paragraph type="secondary" className="!text-sm">
          Ghi nhận hội viên đã vào phòng (nguồn: quầy lễ tân).
        </Typography.Paragraph>
        <Input.TextArea
          rows={2}
          placeholder="Ghi chú (tuỳ chọn)"
          value={ciNote}
          onChange={(e) => setCiNote(e.target.value)}
        />
      </Modal>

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
            await load();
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
              Số tiền: <strong>{Number(payRow.totalAmount).toLocaleString("vi-VN")} ₫</strong>
            </Typography.Text>
          </Space>
        )}
      </Modal>
    </div>
  );
}
