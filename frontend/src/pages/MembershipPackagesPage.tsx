import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  PlusOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Select,
  Space,
  Spin,
  Switch,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiGet, apiGetPaginated, apiPost } from "@/api/client";
import type { MemberReportOverview as MemberPackagesOverview } from "@/api/types";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { PayInvoiceActions } from "@/components/member/PayInvoiceActions";
import { PackageDetailDrawer } from "@/components/packages/PackageDetailDrawer";
import type { MembershipPackageDetail } from "@/components/packages/packageDetailTypes";
import { PageHeader } from "@/components/layout/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { getErrorMessage } from "@/lib/error";

interface PackageRow {
  id: string;
  name: string;
  slug: string;
  packageType: string;
  durationDays: number;
  price: unknown;
  ptSessionsIncluded: number;
  includesGroupClasses: boolean;
  isActive: boolean;
}

interface SubscribeInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: unknown;
}

function packageSubscribeBlocked(
  ov: MemberPackagesOverview | null,
  packageId: string
): { blocked: boolean; reason?: string } {
  if (!ov) return { blocked: false };
  if (ov.pendingPaymentSubscriptions.some((p) => p.package.id === packageId)) {
    return {
      blocked: true,
      reason:
        "Gói này đang có đăng ký chờ thanh toán. Hoàn tất thanh toán trước khi đăng ký lại cùng gói (có thể đăng ký gói khác).",
    };
  }
  const sub = ov.activeSubscriptions.find((s) => s.package.id === packageId);
  if (sub) {
    return {
      blocked: true,
      reason: `Bạn đang có gói này còn hiệu lực đến ${dayjs(sub.endDate).format("DD/MM/YYYY")}. Không đăng ký trùng cùng một gói khi gói đó còn hạn — có thể chọn gói khác.`,
    };
  }
  return { blocked: false };
}

const PKG_TYPES = [
  { value: "DAY_PASS", label: "Day pass" },
  { value: "MONTHLY", label: "Tháng" },
  { value: "QUARTERLY", label: "3 tháng" },
  { value: "SEMI_ANNUAL", label: "6 tháng" },
  { value: "ANNUAL", label: "Năm" },
  { value: "PT_PACKAGE", label: "Gói PT" },
  { value: "GROUP_CLASS_PACKAGE", label: "Lớp nhóm" },
  { value: "CUSTOM", label: "Tuỳ chỉnh" },
];

function packageTypeLabel(t: string) {
  return PKG_TYPES.find((p) => p.value === t)?.label ?? t;
}

export function MembershipPackagesPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const isMember = user?.role === "MEMBER";
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PackageRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [activeOnly, setActiveOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const [subOpen, setSubOpen] = useState(false);
  const [subPkg, setSubPkg] = useState<PackageRow | null>(null);
  const [subInvoice, setSubInvoice] = useState<SubscribeInvoice | null>(null);
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subForm] = Form.useForm();

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailPkg, setDetailPkg] = useState<MembershipPackageDetail | null>(null);

  const [vnpayConfigured, setVnpayConfigured] = useState<boolean | null>(null);
  const [memberOv, setMemberOv] = useState<MemberPackagesOverview | null>(null);

  const loadPackageDetailById = useCallback(
    async (packageId: string) => {
      setDetailOpen(true);
      setDetailLoading(true);
      setDetailPkg(null);
      try {
        const data = await apiGet<MembershipPackageDetail>(`/membership-packages/${packageId}`);
        setDetailPkg(data);
      } catch (e) {
        message.error(getErrorMessage(e, "Không tải được chi tiết gói"));
        setDetailOpen(false);
      } finally {
        setDetailLoading(false);
      }
    },
    [message]
  );

  const openPackageDetail = useCallback(
    (pkg: PackageRow) => {
      void loadPackageDetailById(pkg.id);
    },
    [loadPackageDetailById]
  );

  const refreshMemberOverview = useCallback(async () => {
    if (!isMember) {
      setMemberOv(null);
      return;
    }
    try {
      const d = await apiGet<MemberPackagesOverview>("/reports/member-overview");
      setMemberOv(d);
    } catch {
      setMemberOv(null);
    }
  }, [isMember]);

  const closePackageDetail = useCallback(() => {
    setDetailOpen(false);
    setDetailPkg(null);
  }, []);

  const openSubscribe = useCallback(
    (pkg: PackageRow) => {
      setSubPkg(pkg);
      setSubInvoice(null);
      subForm.resetFields();
      setSubOpen(true);
      if (isMember) {
        void apiGet<{ configured: boolean }>("/payments/vnpay/status")
          .then((s) => setVnpayConfigured(s.configured))
          .catch(() => setVnpayConfigured(false));
      }
    },
    [isMember, subForm]
  );

  const closeSubscribe = useCallback(() => {
    setSubOpen(false);
    setSubPkg(null);
    setSubInvoice(null);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGetPaginated<PackageRow>("/membership-packages", {
        page,
        limit,
        activeOnly: activeOnly || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } finally {
      setLoading(false);
    }
  }, [page, limit, activeOnly]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    void refreshMemberOverview();
  }, [refreshMemberOverview]);

  useEffect(() => {
    const pid = searchParams.get("detailPackage");
    if (!pid || !isMember) return;
    void loadPackageDetailById(pid);
    const next = new URLSearchParams(searchParams);
    next.delete("detailPackage");
    setSearchParams(next, { replace: true });
  }, [isMember, searchParams, setSearchParams, loadPackageDetailById]);

  useEffect(() => {
    if (!isMember) {
      setVnpayConfigured(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const s = await apiGet<{ configured: boolean }>("/payments/vnpay/status");
        if (!cancelled) setVnpayConfigured(s.configured);
      } catch {
        if (!cancelled) setVnpayConfigured(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMember]);

  const showDevSimulate = import.meta.env.DEV && vnpayConfigured === false;

  const activePackageIdSet = new Set(memberOv?.activeSubscriptions.map((s) => s.package.id) ?? []);

  return (
    <div>
      <PageHeader
        title="Gói tập"
        description={
          isMember
            ? vnpayConfigured === true
              ? "Chọn gói đang bán, đăng ký và thanh toán an toàn qua VNPAY."
              : vnpayConfigured === false
                ? "Chọn gói đang bán và đăng ký. Cần cấu hình VNPAY trên server để thanh toán trực tuyến."
                : "Chọn gói đang bán và đăng ký trực tuyến."
            : "Cấu hình giá và thời hạn — chỉ Admin có thể tạo gói mới."
        }
        extra={
          isAdmin ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              Tạo gói
            </Button>
          ) : null
        }
      />
      {isMember && vnpayConfigured === false ? (
        <Alert
          className="mb-4 !rounded-xl border-amber-200/80 bg-amber-50/90"
          type="warning"
          showIcon
          message="Thanh toán VNPAY chưa sẵn sàng"
          description={
            <>
              Server thiếu đủ biến môi trường (TMN, secret, URL cổng thanh toán và URL return backend). Hãy đặt{" "}
              <code className="rounded bg-white/80 px-1">VNPAY_BACKEND_RETURN_URL</code> trỏ tới{" "}
              <code className="rounded bg-white/80 px-1">…/api/v1/payments/vnpay/return</code> trên backend, hoặc{" "}
              <code className="rounded bg-white/80 px-1">BACKEND_PUBLIC_URL</code> để hệ thống tự ghép đường dẫn. Trên
              máy dev, chỉ cần TMN + secret + VNPAY_URL là đủ (return mặc định theo cổng PORT).
            </>
          }
        />
      ) : null}

      {isMember && (memberOv?.activeSubscriptions?.length ?? 0) > 0 ? (
        <div className="mb-6 space-y-3">
          <Typography.Text strong className="text-slate-700">
            Gói đăng ký đang hiệu lực
          </Typography.Text>
          {memberOv!.activeSubscriptions.map((sub) => (
            <Card
              key={sub.id}
              className="!rounded-2xl border-emerald-100 bg-gradient-to-br from-emerald-50/90 via-white to-slate-50/80 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Tag color={sub.status === "SUSPENDED" ? "default" : "success"} className="!m-0">
                      {sub.status === "SUSPENDED" ? "Tạm ngưng" : "Đang hiệu lực"}
                    </Tag>
                    <Typography.Title level={5} className="!mb-0 !text-base !font-semibold !text-slate-900">
                      {sub.package.name}
                    </Typography.Title>
                  </div>
                  <Typography.Text type="secondary" className="text-sm">
                    Hết hạn:{" "}
                    <strong className="text-slate-700">{dayjs(sub.endDate).format("DD/MM/YYYY")}</strong>
                    {sub.package.includesGroupClasses ? " · Có quyền lớp nhóm" : null}
                  </Typography.Text>
                </div>
                <Space wrap className="justify-end">
                  {sub.package.includesGroupClasses ? (
                    <Button
                      size="large"
                      className="!h-11 !rounded-xl !font-semibold"
                      icon={<CalendarOutlined />}
                      onClick={() => navigate("/my-schedule?section=classes")}
                    >
                      Lịch lớp & ghi danh
                    </Button>
                  ) : null}
                  {sub.package.ptSessionsIncluded > 0 ? (
                    <Button
                      size="large"
                      className="!h-11 !rounded-xl !font-semibold"
                      icon={<ThunderboltOutlined />}
                      onClick={() => navigate("/pt-bookings")}
                    >
                      Đặt lịch PT
                    </Button>
                  ) : null}
                  <Button
                    type="primary"
                    size="large"
                    className="!h-11 !rounded-xl !font-semibold"
                    onClick={() => void loadPackageDetailById(sub.package.id)}
                  >
                    Xem chi tiết gói
                  </Button>
                </Space>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {isMember && (memberOv?.pendingPaymentSubscriptions?.length ?? 0) > 0 ? (
        <Alert
          className="mb-6 !rounded-xl"
          type="warning"
          showIcon
          message="Có đăng ký chờ thanh toán"
          description={
            <div className="space-y-3 text-sm">
              {memberOv!.pendingPaymentSubscriptions.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col gap-2 rounded-lg border border-amber-100/80 bg-white/60 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="font-medium text-slate-800">{p.package.name}</div>
                    {p.pendingInvoice ? (
                      <div className="text-xs text-slate-500">
                        HĐ {p.pendingInvoice.invoiceNumber} ·{" "}
                        {Number(p.pendingInvoice.totalAmount).toLocaleString("vi-VN")} ₫
                      </div>
                    ) : (
                      <Typography.Text type="secondary" className="!text-xs">
                        Chưa thấy hóa đơn — xem tại <Link to="/account">Tài khoản</Link>.
                      </Typography.Text>
                    )}
                  </div>
                  <div className="shrink-0">
                    {p.pendingInvoice ? (
                      <PayInvoiceActions
                        invoiceId={p.pendingInvoice.id}
                        size="small"
                        onSuccess={() => void refreshMemberOverview()}
                      />
                    ) : (
                      <Link to="/account">
                        <Button size="small" type="primary">
                          Mở hóa đơn chờ
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              ))}
              <Typography.Text type="secondary" className="!text-xs">
                Hoàn tất thanh toán để kích hoạt gói. Bạn vẫn có thể đăng ký <strong>gói khác</strong>; không thể tạo
                thêm đăng ký <strong>cùng gói</strong> khi gói đó đang chờ thanh toán.
              </Typography.Text>
            </div>
          }
          action={
            <Space direction="vertical" size="small">
              <Link to="/my-subscriptions">
                <Button size="small">Gói đăng ký của tôi</Button>
              </Link>
              <Link to="/my-payments">
                <Button size="small" type="link" className="!px-0">
                  Lịch sử thanh toán
                </Button>
              </Link>
            </Space>
          }
        />
      ) : null}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600">Chỉ gói đang bán</span>
          <Switch checked={activeOnly} onChange={(v) => { setPage(1); setActiveOnly(v); }} />
        </div>
        {!loading && total > 0 ? (
          <Typography.Text type="secondary" className="text-sm">
            {total} gói{activeOnly ? " đang mở bán" : ""}
          </Typography.Text>
        ) : null}
      </div>

      {!loading && rows.length === 0 ? (
        <Empty className="py-16" description="Không có gói tập phù hợp bộ lọc" />
      ) : (
        <Spin spinning={loading}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((pkg) => {
              const priceStr = `${Number(pkg.price).toLocaleString("vi-VN")} ₫`;
              const inactive = !pkg.isActive;
              const { blocked: pkgBlocked, reason: pkgBlockReason } = packageSubscribeBlocked(memberOv, pkg.id);
              return (
                <Card
                  key={pkg.id}
                  className={`package-card h-full overflow-hidden !rounded-2xl !border-slate-200/90 transition-shadow duration-300 ${
                    inactive ? "!opacity-75 !grayscale-[0.35]" : "hover:!shadow-lg hover:!border-emerald-200/70"
                  }`}
                  styles={{
                    body: { padding: 0, display: "flex", flexDirection: "column", height: "100%" },
                  }}
                >
                  <div
                    className={`h-1.5 w-full shrink-0 ${inactive ? "bg-slate-300" : "bg-gradient-to-r from-brand-600 via-emerald-500 to-teal-500"}`}
                  />
                  <div className="flex flex-1 flex-col p-5 pt-4">
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                      <Typography.Title level={5} className="!mb-0 !pr-2 !text-base !font-semibold !leading-snug !text-slate-900">
                        {pkg.name}
                      </Typography.Title>
                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        {activePackageIdSet.has(pkg.id) ? (
                          <Tag color="processing" className="!m-0">
                            Gói đang dùng
                          </Tag>
                        ) : null}
                        <Tag className="!m-0 border-slate-200 bg-slate-50 text-slate-600">
                          {packageTypeLabel(pkg.packageType)}
                        </Tag>
                      </div>
                    </div>

                    <div className="mb-4">
                      <div className="text-2xl font-bold tracking-tight text-emerald-700">{priceStr}</div>
                      <div className="mt-0.5 text-sm text-slate-500">
                        <ClockCircleOutlined className="mr-1.5 opacity-70" />
                        {pkg.durationDays} ngày sử dụng
                      </div>
                    </div>

                    <ul className="mb-5 flex flex-1 flex-col gap-2 text-sm text-slate-600">
                      <li className="flex items-center gap-2">
                        <ThunderboltOutlined className="text-amber-500" />
                        <span>
                          <strong className="font-medium text-slate-700">{pkg.ptSessionsIncluded}</strong> buổi PT kèm
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <TeamOutlined className={pkg.includesGroupClasses ? "text-sky-500" : "text-slate-300"} />
                        <span>
                          Lớp nhóm:{" "}
                          {pkg.includesGroupClasses ? (
                            <Tag color="blue" className="!m-0 align-middle">
                              Có
                            </Tag>
                          ) : (
                            <span className="text-slate-400">Không</span>
                          )}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircleOutlined className={pkg.isActive ? "text-emerald-600" : "text-slate-300"} />
                        <span>
                          Trạng thái:{" "}
                          {pkg.isActive ? (
                            <Tag color="success" className="!m-0">
                              Đang bán
                            </Tag>
                          ) : (
                            <Tag className="!m-0">Tạm ngưng</Tag>
                          )}
                        </span>
                      </li>
                    </ul>

                    <Space direction="vertical" size={10} className="!mt-auto !w-full">
                      <Button
                        block
                        size="large"
                        className="!h-11 !rounded-xl !font-medium"
                        onClick={() => void openPackageDetail(pkg)}
                      >
                        Xem chi tiết gói
                      </Button>
                      {isMember ? (
                        <Tooltip title={pkgBlocked && !inactive ? pkgBlockReason : undefined}>
                          <span className="block w-full">
                            <Button
                              type="primary"
                              block
                              size="large"
                              disabled={inactive || pkgBlocked}
                              className="!h-11 !rounded-xl !font-semibold"
                              onClick={() => openSubscribe(pkg)}
                            >
                              {inactive
                                ? "Chưa mở đăng ký"
                                : pkgBlocked
                                  ? "Không thể đăng ký lại gói này"
                                  : "Đăng ký gói này"}
                            </Button>
                          </span>
                        </Tooltip>
                      ) : (
                        <Typography.Text type="secondary" className="block text-center text-xs">
                          Đăng nhập hội viên để đăng ký gói trực tuyến.
                        </Typography.Text>
                      )}
                    </Space>
                  </div>
                </Card>
              );
            })}
          </div>
        </Spin>
      )}

      {total > limit ? (
        <div className="mt-8 flex justify-center border-t border-slate-100 pt-6">
          <Pagination current={page} pageSize={limit} total={total} onChange={setPage} showSizeChanger={false} />
        </div>
      ) : null}

      <PackageDetailDrawer
        open={detailOpen}
        loading={detailLoading}
        pkg={detailPkg}
        onClose={closePackageDetail}
        packageTypeLabel={packageTypeLabel}
        viewerRole={user?.role}
      />

      <Modal
        title="Tạo gói tập"
        open={open}
        onCancel={() => setOpen(false)}
        okText="Lưu"
        confirmLoading={submitting}
        onOk={() => form.submit()}
        destroyOnClose
        width={760}
        bodyStyle={{ maxHeight: "85vh", overflowY: "auto" }}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ ptSessionsIncluded: 0, includesGroupClasses: false }}
          onFinish={async (v: Record<string, unknown>) => {
            setSubmitting(true);
            try {
              const slug =
                String(v.slug || "")
                  .trim()
                  .toLowerCase()
                  .replace(/\s+/g, "-") ||
                `goi-${Date.now()}`;
              await apiPost("/membership-packages", {
                name: v.name,
                slug,
                description: v.description || undefined,
                ptProgramDescription: String(v.ptProgramDescription ?? "").trim() || undefined,
                packageType: v.packageType,
                durationDays: v.durationDays,
                price: v.price,
                ptSessionsIncluded: v.ptSessionsIncluded ?? 0,
                includesGroupClasses: !!v.includesGroupClasses,
                maxGroupClassesPerMonth: v.maxGroupClassesPerMonth ?? null,
              });
              message.success("Đã tạo gói");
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
          <Form.Item name="name" label="Tên gói" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="slug" label="Slug (URL) — để trống sẽ tự tạo">
            <Input placeholder="vd: goi-vang-3-thang" />
          </Form.Item>
          <Form.Item name="packageType" label="Loại" rules={[{ required: true }]}>
            <Select options={PKG_TYPES} />
          </Form.Item>
          <Form.Item name="durationDays" label="Thời hạn (ngày)" rules={[{ required: true }]}>
            <InputNumber min={1} className="!w-full" />
          </Form.Item>
          <Form.Item name="price" label="Giá (₫)" rules={[{ required: true }]}>
            <InputNumber min={0} className="!w-full" formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")} />
          </Form.Item>
          <Form.Item name="ptSessionsIncluded" label="Số buổi PT kèm">
            <InputNumber min={0} className="!w-full" />
          </Form.Item>
          <Form.Item name="includesGroupClasses" label="Bao gồm lớp nhóm" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="description" label="Mô tả hiển thị (tổng quan)" getValueFromEvent={(x) => x}>
            <RichTextEditor minHeight={160} placeholder="Giới thiệu gói — có thể chèn ảnh base64." />
          </Form.Item>
          <Form.Item
            name="ptProgramDescription"
            label="Mô tả chương trình PT (khi gói có buổi PT)"
            tooltip="Hiển thị trong màn chi tiết gói — hội viên xem quy trình & nội dung PT."
            getValueFromEvent={(x) => x}
          >
            <RichTextEditor
              minHeight={220}
              placeholder="Ví dụ: Phân bổ buổi PT, nội dung buổi tập, lưu ý đặt lịch…"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={subInvoice ? "Thanh toán đăng ký" : "Đăng ký gói tập"}
        open={subOpen}
        onCancel={closeSubscribe}
        destroyOnClose
        width={520}
        footer={
          subInvoice ? (
            <Space wrap className="!gap-2">
              <Button onClick={closeSubscribe}>Đóng</Button>
              {showDevSimulate ? (
                <Button
                  loading={subSubmitting}
                  onClick={async () => {
                    if (!subInvoice) return;
                    setSubSubmitting(true);
                    try {
                      await apiPost("/payments/online-self", { invoiceId: subInvoice.id });
                      message.success("Đã ghi nhận thanh toán (chế độ dev, không qua VNPAY).");
                      closeSubscribe();
                      fetchData();
                      void refreshMemberOverview();
                    } catch (e) {
                      message.error(getErrorMessage(e));
                    } finally {
                      setSubSubmitting(false);
                    }
                  }}
                >
                  Ghi nhận thử (dev)
                </Button>
              ) : null}
              <Button
                type="primary"
                loading={subSubmitting}
                onClick={async () => {
                  if (!subInvoice) return;
                  setSubSubmitting(true);
                  try {
                    const res = await apiPost<{ paymentUrl: string }>("/payments/vnpay/create", {
                      invoiceId: subInvoice.id,
                    });
                    window.location.href = res.paymentUrl;
                  } catch (e) {
                    message.error(
                      getErrorMessage(
                        e,
                        "Không tạo được phiên thanh toán. Kiểm tra cấu hình VNPAY trên server hoặc thử lại sau."
                      )
                    );
                  } finally {
                    setSubSubmitting(false);
                  }
                }}
              >
                Thanh toán VNPAY
              </Button>
            </Space>
          ) : (
            <Space>
              <Button onClick={closeSubscribe}>Hủy</Button>
              <Button
                type="primary"
                loading={subSubmitting}
                onClick={async () => {
                  if (!subPkg) return;
                  try {
                    await subForm.validateFields();
                  } catch {
                    return;
                  }
                  const v = subForm.getFieldsValue();
                  setSubSubmitting(true);
                  try {
                    const body: { packageId: string; discountCode?: string } = {
                      packageId: subPkg.id,
                    };
                    const dc = String(v.discountCode ?? "").trim();
                    if (dc) body.discountCode = dc;
                    const res = await apiPost<{ subscription: unknown; invoice: SubscribeInvoice }>(
                      "/subscriptions/me",
                      body
                    );
                    setSubInvoice(res.invoice);
                    message.success("Đã tạo hóa đơn. Tiếp tục thanh toán.");
                    void refreshMemberOverview();
                  } catch (e) {
                    message.error(getErrorMessage(e));
                  } finally {
                    setSubSubmitting(false);
                  }
                }}
              >
                Đăng ký
              </Button>
            </Space>
          )
        }
      >
        {subPkg && !subInvoice ? (
          <div>
            <Typography.Paragraph>
              <strong>{subPkg.name}</strong> — {Number(subPkg.price).toLocaleString("vi-VN")} ₫ /{" "}
              {subPkg.durationDays} ngày
            </Typography.Paragraph>
            <Form form={subForm} layout="vertical">
              <Form.Item name="discountCode" label="Mã giảm giá (tuỳ chọn)">
                <Input placeholder="VD: SUMMER2025" />
              </Form.Item>
            </Form>
          </div>
        ) : null}
        {subInvoice && subPkg ? (
          <div className="space-y-2">
            <Typography.Paragraph className="!mb-0">
              Hóa đơn <strong>{subInvoice.invoiceNumber}</strong>
            </Typography.Paragraph>
            <Typography.Paragraph type="secondary" className="!mb-0 !text-sm">
              Số tiền: <strong>{Number(subInvoice.totalAmount).toLocaleString("vi-VN")} ₫</strong>
            </Typography.Paragraph>
            <Typography.Text type="secondary" className="text-sm">
              {vnpayConfigured ? (
                <>
                  Bạn sẽ được chuyển tới trang thanh toán VNPAY. Sau khi hoàn tất, hệ thống cập nhật hóa đơn và kích
                  hoạt gói. <Link to="/my-payments">Lịch sử thanh toán</Link>
                </>
              ) : (
                <>
                  Khi VNPAY đã cấu hình, bấm &quot;Thanh toán VNPAY&quot; để thanh toán thật.
                  {showDevSimulate ? (
                    <>
                      {" "}
                      Trên dev có thể dùng &quot;Ghi nhận thử&quot; để test không qua cổng.
                    </>
                  ) : null}{" "}
                  <Link to="/my-payments">Lịch sử thanh toán</Link>
                </>
              )}
            </Typography.Text>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
