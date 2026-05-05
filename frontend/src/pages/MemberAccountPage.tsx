import {
  CalendarOutlined,
  CreditCardOutlined,
  FileTextOutlined,
  GiftOutlined,
  LockOutlined,
  ScheduleOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiGetPaginated, fetchAccountMe, patchAccountMe } from "@/api/client";
import type { AccountMePayload } from "@/api/types";
import { PayInvoiceActions } from "@/components/member/PayInvoiceActions";
import { PageHeader } from "@/components/layout/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";
import { invoiceStatusLabelVi } from "@/lib/statusLabels";
import type { ColumnsType } from "antd/es/table";

interface PendingInvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: unknown;
  createdAt: string;
}

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ""));
    r.onerror = () => reject(new Error("Không đọc được file"));
    r.readAsDataURL(file);
  });
}

export function MemberAccountPage() {
  const { message } = App.useApp();
  const { refreshMe } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<AccountMePayload | null>(null);
  const [pendingInvoices, setPendingInvoices] = useState<PendingInvoiceRow[]>([]);
  const [vnpayConfigured, setVnpayConfigured] = useState<boolean | null>(null);
  const [form] = Form.useForm();
  const showDevSimulate = import.meta.env.DEV && vnpayConfigured === false;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = await fetchAccountMe();
      setProfile(p);
      form.setFieldsValue({
        fullName: p.fullName,
        phone: p.phone ?? "",
        idCard: p.member?.idCard ?? "",
        address: p.member?.address ?? "",
        gender: p.member?.gender ?? undefined,
        dateOfBirth: p.member?.dateOfBirth ? dayjs(p.member.dateOfBirth) : undefined,
      });
      try {
        const inv = await apiGetPaginated<PendingInvoiceRow>("/invoices/me", {
          limit: 30,
          status: "PENDING",
        });
        setPendingInvoices(inv.data);
      } catch {
        setPendingInvoices([]);
      }
      try {
        const st = await apiGet<{ configured: boolean }>("/payments/vnpay/status");
        setVnpayConfigured(st.configured);
      } catch {
        setVnpayConfigured(false);
      }
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [form, message]);

  const pendingCols: ColumnsType<PendingInvoiceRow> = [
    { title: "Số HĐ", dataIndex: "invoiceNumber", ellipsis: true },
    {
      title: "Số tiền",
      key: "amt",
      width: 140,
      render: (_, r) => `${Number(r.totalAmount).toLocaleString("vi-VN")} ₫`,
    },
    {
      title: "TT",
      dataIndex: "status",
      width: 120,
      render: (s: string) => <Tag color="warning">{invoiceStatusLabelVi(s)}</Tag>,
    },
    {
      title: "",
      key: "pay",
      width: 220,
      render: (_, r) => (
        <PayInvoiceActions invoiceId={r.id} size="small" onSuccess={() => load()} />
      ),
    },
  ];

  useEffect(() => {
    void load();
  }, [load]);

  const onPickImage = async (file: File | null, field: "avatarUrl" | "cardPhotoUrl") => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      message.warning("Chọn file ảnh");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      message.warning("Ảnh tối đa 4MB");
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    if (field === "avatarUrl") {
      setProfile((prev) => (prev ? { ...prev, avatarUrl: dataUrl } : prev));
    } else {
      setProfile((prev) =>
        prev?.member ? { ...prev, member: { ...prev.member, cardPhotoUrl: dataUrl } } : prev
      );
    }
    message.success("Đã tải ảnh (sẽ lưu base64 khi bấm Lưu)");
  };

  if (!profile && !loading) {
    return (
      <div>
        <PageHeader title="Tài khoản" description="Không tải được hồ sơ." />
        <Button onClick={() => load()}>Thử lại</Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Tài khoản hội viên"
        description="Cập nhật hồ sơ, ảnh đại diện và thẻ (lưu dạng base64 trong CSDL). Truy cập nhanh các khu vực dành cho bạn."
      />

      <Card title="Hóa đơn chờ thanh toán" className="mb-6 !rounded-2xl" loading={loading}>
        {vnpayConfigured === false && !showDevSimulate ? (
          <Typography.Paragraph type="secondary" className="!mb-3 !text-sm">
            VNPAY chưa được cấu hình trên server — liên hệ quầy để thanh toán trực tiếp, hoặc chờ kích hoạt cổng
            thanh toán.
          </Typography.Paragraph>
        ) : null}
        {pendingInvoices.length === 0 && !loading ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có hóa đơn chờ thanh toán" />
        ) : (
          <Table<PendingInvoiceRow>
            rowKey="id"
            size="small"
            pagination={false}
            columns={pendingCols}
            dataSource={pendingInvoices}
            locale={{ emptyText: "—" }}
          />
        )}
      </Card>

      <Row gutter={[16, 16]} className="mb-6">
        <Col xs={24} md={12} lg={8}>
          <Card title="Lịch & gói" className="h-full !rounded-2xl" loading={loading}>
            <Space direction="vertical" className="w-full">
              <Link to="/my-schedule">
                <Button block icon={<ScheduleOutlined />}>
                  Lịch của tôi
                </Button>
              </Link>
              <Link to="/my-subscriptions">
                <Button block icon={<GiftOutlined />}>
                  Gói đăng ký của tôi
                </Button>
              </Link>
              <Link to="/packages">
                <Button block icon={<GiftOutlined />}>
                  Gói tập & đăng ký mới
                </Button>
              </Link>
              <Link to="/my-payments">
                <Button block icon={<CreditCardOutlined />}>
                  Lịch sử thanh toán
                </Button>
              </Link>
            </Space>
          </Card>
        </Col>
        <Col xs={24} md={12} lg={8}>
          <Card title="Nội dung" className="h-full !rounded-2xl" loading={loading}>
            <Space direction="vertical" className="w-full">
              <Link to="/articles">
                <Button block icon={<FileTextOutlined />}>
                  Bài viết
                </Button>
              </Link>
              <Link to="/trainers">
                <Button block icon={<UserOutlined />}>
                  Huấn luyện viên
                </Button>
              </Link>
              <Link to="/class-schedules">
                <Button block icon={<CalendarOutlined />}>
                  Lịch lớp nhóm
                </Button>
              </Link>
            </Space>
          </Card>
        </Col>
        <Col xs={24} md={12} lg={8}>
          <Card title="Bảo mật" className="h-full !rounded-2xl" loading={loading}>
            <Typography.Paragraph type="secondary" className="!text-sm">
              Đổi mật khẩu trong mục cài đặt chung.
            </Typography.Paragraph>
            <Link to="/settings">
              <Button block icon={<LockOutlined />}>
                Đổi mật khẩu
              </Button>
            </Link>
          </Card>
        </Col>
      </Row>

      <Card title="Thông tin cá nhân" className="!rounded-2xl" loading={loading}>
        <Form
          form={form}
          layout="vertical"
          className="max-w-2xl"
          onFinish={async (v) => {
            setSaving(true);
            try {
              const body: Record<string, unknown> = {
                fullName: String(v.fullName).trim(),
                phone: String(v.phone ?? "").trim() || null,
                idCard: String(v.idCard ?? "").trim() || null,
                address: String(v.address ?? "").trim() || null,
                gender: v.gender ?? null,
                dateOfBirth: v.dateOfBirth
                  ? (v.dateOfBirth as dayjs.Dayjs).format("YYYY-MM-DD")
                  : null,
                avatarUrl: profile?.avatarUrl ?? null,
                cardPhotoUrl: profile?.member?.cardPhotoUrl ?? null,
              };
              const next = await patchAccountMe(body);
              setProfile(next);
              await refreshMe();
              message.success("Đã lưu hồ sơ");
            } catch (e) {
              message.error(getErrorMessage(e));
            } finally {
              setSaving(false);
            }
          }}
        >
          <Typography.Text type="secondary" className="mb-4 block text-sm">
            Email đăng nhập: <strong>{profile?.email}</strong> (không đổi tại đây)
          </Typography.Text>
          {profile?.member?.memberCode ? (
            <Typography.Text type="secondary" className="mb-4 block text-sm">
              Mã hội viên: <strong>{profile.member.memberCode}</strong>
            </Typography.Text>
          ) : null}

          <div className="mb-4 flex flex-wrap items-end gap-6">
            <div>
              <div className="mb-1 text-sm text-slate-600">Ảnh đại diện (base64)</div>
              {profile?.avatarUrl?.startsWith("data:image") ? (
                <img
                  src={profile.avatarUrl}
                  alt=""
                  className="mb-2 h-24 w-24 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="mb-2 flex h-24 w-24 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                  —
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                className="max-w-xs text-sm"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  void onPickImage(f ?? null, "avatarUrl");
                  e.target.value = "";
                }}
              />
            </div>
            <div>
              <div className="mb-1 text-sm text-slate-600">Ảnh thẻ / CCCD (base64)</div>
              {profile?.member?.cardPhotoUrl?.startsWith("data:image") ? (
                <img
                  src={profile.member.cardPhotoUrl}
                  alt=""
                  className="mb-2 h-20 max-w-[200px] rounded border border-slate-200 object-cover"
                />
              ) : (
                <div className="mb-2 rounded border border-dashed border-slate-300 bg-slate-50 px-3 py-6 text-center text-xs text-slate-400">
                  Chưa có ảnh
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                className="max-w-xs text-sm"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  void onPickImage(f ?? null, "cardPhotoUrl");
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          <Form.Item name="fullName" label="Họ tên" rules={[{ required: true, message: "Bắt buộc" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Số điện thoại">
            <Input />
          </Form.Item>
          <Form.Item name="idCard" label="CMND / CCCD">
            <Input />
          </Form.Item>
          <Form.Item name="gender" label="Giới tính">
            <Select
              allowClear
              placeholder="Chọn"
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
          <Button type="primary" htmlType="submit" loading={saving}>
            Lưu hồ sơ
          </Button>
        </Form>
      </Card>
    </div>
  );
}
