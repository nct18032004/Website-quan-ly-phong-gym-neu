import {
  ArrowLeftOutlined,
  CalendarOutlined,
  CommentOutlined,
  DollarOutlined,
  LockOutlined,
  ReadOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { App, Button, Card, Form, Input, Segmented, Typography } from "antd";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  forgotPasswordRequest,
  registerMemberRequest,
  resetPasswordRequest,
  verifyEmailRequest,
} from "@/api/client";
import { getErrorMessage } from "@/lib/error";
import { NeuFitHubIcon } from "@/components/branding/NeuFitHubLogo";

type AuthView = "login" | "register" | "verify" | "forgot";

/** Backend trả thêm `otp` khi dev / SMTP không gửi được — toast phải hiển thị cả mã. */
function otpDevToastContent(messageText: string, otp: string): ReactNode {
  return (
    <div className="max-w-[280px]">
      <div className="text-sm leading-snug">{messageText}</div>
      <div className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-center font-mono text-[1.05rem] font-semibold tracking-[0.2em] text-emerald-900">
        {otp}
      </div>
    </div>
  );
}

const HERO_FEATURES = [
  { icon: <CalendarOutlined className="text-lg text-emerald-300" />, title: "Lịch & lớp", desc: "Đăng ký gói, lớp nhóm" },
  { icon: <DollarOutlined className="text-lg text-emerald-300" />, title: "Thanh toán", desc: "VNPAY & lịch sử" },
  { icon: <ReadOutlined className="text-lg text-emerald-300" />, title: "Bài viết", desc: "Kiến thức & tin tức" },
  { icon: <CommentOutlined className="text-lg text-emerald-300" />, title: "Chatbot", desc: "Tư vấn nhanh 24/7" },
] as const;

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [view, setView] = useState<AuthView>("login");

  useEffect(() => {
    if (!user) return;
    navigate(user.role === "ADMIN" ? "/admin" : "/", { replace: true });
  }, [user, navigate]);

  const cardBodyPadding = { padding: "2.35rem 2.65rem 2.25rem" };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 lg:flex-row">
      {/* Mobile: thanh thương hiệu */}
      <div className="relative z-[1] flex items-center gap-3 border-b border-white/10 bg-gradient-to-br from-[#0c1222] via-[#134e2a] to-[#0f172a] px-5 py-4 text-white lg:hidden">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
          <NeuFitHubIcon size={32} />
        </div>
        <div>
          <div className="text-base font-semibold tracking-tight">NEU FitHub</div>
          <div className="text-xs text-white/60">Đăng nhập & đăng ký hội viên</div>
        </div>
      </div>

      {/* Desktop: hero */}
      <div className="login-hero-panel relative z-0 hidden min-h-0 w-1/2 flex-col justify-between p-11 pl-14 pr-8 pt-12 pb-10 text-white lg:flex xl:p-14 xl:pl-16">
        <div className="relative z-[3] max-w-lg">
          <div className="mb-12 flex items-center gap-4">
            <div className="flex h-[4.25rem] w-[4.25rem] items-center justify-center rounded-2xl bg-white/12 shadow-lg ring-1 ring-white/20 backdrop-blur-md">
              <NeuFitHubIcon size={48} />
            </div>
            <div>
              <div className="text-xl font-semibold tracking-tight text-white">NEU FitHub</div>
              <div className="mt-0.5 text-sm text-white/65">Hệ thống quản lý phòng tập</div>
            </div>
          </div>
          <Typography.Title
            level={2}
            className="!mb-5 !max-w-lg !text-[1.65rem] !font-semibold !leading-[1.25] !tracking-tight !text-white xl:!text-3xl"
          >
            Vận hành chuyên nghiệp, trải nghiệm hội viên tốt hơn
          </Typography.Title>
          <Typography.Paragraph className="!mb-10 !max-w-md !text-[0.98rem] !leading-relaxed !text-white/75">
            Đăng ký online, OTP email, lịch sử thanh toán, bài viết và trợ lý ảo trong app — gọn gàng, chuyên nghiệp.
          </Typography.Paragraph>

          <div className="grid max-w-md grid-cols-2 gap-3">
            {HERO_FEATURES.map((f) => (
              <div key={f.title} className="login-feature-tile flex flex-col gap-1.5 p-3.5">
                <div className="flex items-center gap-2">
                  {f.icon}
                  <span className="text-sm font-semibold text-white">{f.title}</span>
                </div>
                <span className="pl-[1.65rem] text-xs leading-snug text-white/55">{f.desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-[3] flex max-w-md items-start gap-2.5 text-sm leading-snug text-white/48">
          <SafetyCertificateOutlined className="mt-0.5 shrink-0 text-base text-white/40" />
          <span>Kết nối API qua HTTPS trong môi trường production</span>
        </div>

        <div className="pointer-events-none absolute inset-0 z-[1] opacity-[0.32] [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.11)_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="pointer-events-none absolute -right-24 top-1/4 z-[1] h-[28rem] w-[28rem] rounded-full bg-emerald-500/22 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 bottom-0 z-[1] h-72 w-72 rounded-full bg-indigo-500/18 blur-3xl" />
      </div>

      {/* Cột form */}
      <div className="login-auth-column flex flex-1 flex-col justify-center px-5 py-8 sm:px-8 lg:min-h-screen lg:py-10 lg:pl-6 lg:pr-10 xl:px-14">
        <Card className="auth-card-surface mx-auto w-full max-w-[460px] border-0 !shadow-none" styles={{ body: cardBodyPadding }}>
          {view === "login" || view === "register" ? (
            <>
              <Typography.Title level={4} className="!mb-1 !mt-1 !text-slate-900 !font-semibold !tracking-tight">
                {view === "login" ? "Chào mừng trở lại" : "Tạo tài khoản hội viên"}
              </Typography.Title>
              <Typography.Paragraph type="secondary" className="!mb-6 !mt-0 !text-[0.9375rem] !leading-relaxed">
                {view === "login"
                  ? "Đăng nhập bằng email và mật khẩu để tiếp tục."
                  : "Điền thông tin — chúng tôi gửi OTP xác thực qua email."}
              </Typography.Paragraph>

              <Segmented
                block
                size="large"
                className="login-segmented !mb-7 w-full"
                value={view}
                onChange={(v) => setView(v as AuthView)}
                options={[
                  { label: "Đăng nhập", value: "login" },
                  { label: "Đăng ký hội viên", value: "register" },
                ]}
              />

              {view === "login" ? (
                <Form
                  layout="vertical"
                  requiredMark={false}
                  size="large"
                  className="login-form-fields"
                  onFinish={async (v: { email: string; password: string }) => {
                    try {
                      const u = await login(v.email, v.password);
                      message.success("Đăng nhập thành công");
                      navigate(u.role === "ADMIN" ? "/admin" : "/", { replace: true });
                    } catch (e) {
                      message.error(getErrorMessage(e, "Đăng nhập thất bại"));
                    }
                  }}
                >
                  <Form.Item
                    name="email"
                    label={<span className="text-slate-700">Email</span>}
                    rules={[{ required: true, type: "email", message: "Nhập email hợp lệ" }]}
                  >
                    <Input
                      className="!rounded-[10px]"
                      prefix={<UserOutlined className="text-slate-400" />}
                      placeholder="you@example.com"
                    />
                  </Form.Item>
                  <Form.Item
                    name="password"
                    label={<span className="text-slate-700">Mật khẩu</span>}
                    rules={[{ required: true, message: "Nhập mật khẩu" }]}
                  >
                    <Input.Password
                      className="!rounded-[10px]"
                      prefix={<LockOutlined className="text-slate-400" />}
                      placeholder="••••••••"
                    />
                  </Form.Item>
                  <Form.Item className="!mb-0 !mt-8">
                    <Button type="primary" htmlType="submit" block className="!h-12 !rounded-xl !text-base !font-semibold shadow-sm">
                      Đăng nhập
                    </Button>
                  </Form.Item>
                </Form>
              ) : (
                <Form
                  layout="vertical"
                  requiredMark={false}
                  size="large"
                  className="login-form-fields"
                  onFinish={async (v: { email: string; password: string; fullName: string; phone?: string }) => {
                    try {
                      const r = await registerMemberRequest(v);
                      const fallback =
                        "Nếu email hợp lệ, mã OTP đã được gửi. Kiểm tra hộp thư (và thư mục spam), sau đó xác thực bên dưới.";
                      const text = r.message || fallback;
                      if (r.otp) {
                        message.success({ content: otpDevToastContent(text, r.otp), duration: 30 });
                      } else {
                        message.success(text);
                      }
                      setView("verify");
                    } catch (e) {
                      message.error(getErrorMessage(e, "Đăng ký thất bại"));
                    }
                  }}
                >
                  <Form.Item name="fullName" label={<span className="text-slate-700">Họ tên</span>} rules={[{ required: true }]}>
                    <Input className="!rounded-[10px]" placeholder="Nguyễn Văn A" />
                  </Form.Item>
                  <Form.Item
                    name="email"
                    label={<span className="text-slate-700">Email</span>}
                    rules={[{ required: true, type: "email", message: "Nhập email hợp lệ" }]}
                  >
                    <Input className="!rounded-[10px]" placeholder="you@example.com" />
                  </Form.Item>
                  <Form.Item name="phone" label={<span className="text-slate-700">SĐT (tuỳ chọn)</span>}>
                    <Input className="!rounded-[10px]" placeholder="09xxxxxxxx" />
                  </Form.Item>
                  <Form.Item
                    name="password"
                    label={<span className="text-slate-700">Mật khẩu (tối thiểu 8 ký tự)</span>}
                    rules={[{ required: true, min: 8 }]}
                  >
                    <Input.Password className="!rounded-[10px]" />
                  </Form.Item>
                  <Form.Item className="!mb-0 !mt-8">
                    <Button type="primary" htmlType="submit" block className="!h-12 !rounded-xl !text-base !font-semibold shadow-sm">
                      Gửi OTP xác thực
                    </Button>
                  </Form.Item>
                </Form>
              )}

              <div className="mt-8 flex flex-col gap-3 border-t border-slate-100 pt-7 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <Button type="link" className="!h-auto !p-0 !text-slate-600 hover:!text-emerald-700" onClick={() => setView("verify")}>
                  Xác thực OTP sau đăng ký
                </Button>
                <Button type="link" className="!h-auto !p-0 !text-slate-600 hover:!text-emerald-700" onClick={() => setView("forgot")}>
                  Quên mật khẩu?
                </Button>
              </div>
            </>
          ) : null}

          {view === "verify" ? (
            <>
              <Button
                type="link"
                icon={<ArrowLeftOutlined />}
                className="!mb-2 !-ml-2 !px-2 !text-slate-600 hover:!text-emerald-700"
                onClick={() => setView("login")}
              >
                Quay lại đăng nhập
              </Button>
              <Typography.Title level={4} className="!mb-1 !text-slate-900 !font-semibold">
                Xác thực email (OTP)
              </Typography.Title>
              <Typography.Paragraph type="secondary" className="!mb-6 !text-[0.9375rem]">
                Nhập email đã đăng ký và mã OTP đã gửi tới email (kiểm tra cả thư mục spam).
              </Typography.Paragraph>
              <Form
                layout="vertical"
                requiredMark={false}
                size="large"
                onFinish={async (v: { email: string; otp: string }) => {
                  try {
                    await verifyEmailRequest(v.email, v.otp);
                    message.success("Xác thực thành công — đăng nhập bằng tab Đăng nhập.");
                    setView("login");
                  } catch (e) {
                    message.error(getErrorMessage(e, "OTP không hợp lệ"));
                  }
                }}
              >
                <Form.Item name="email" label={<span className="text-slate-700">Email đã đăng ký</span>} rules={[{ required: true, type: "email" }]}>
                  <Input className="!rounded-[10px]" />
                </Form.Item>
                <Form.Item name="otp" label={<span className="text-slate-700">Mã OTP</span>} rules={[{ required: true }]}>
                  <Input className="!rounded-[10px]" placeholder="6 số" maxLength={10} />
                </Form.Item>
                <Form.Item className="!mb-0 !mt-8">
                  <Button type="primary" htmlType="submit" block className="!h-12 !rounded-xl !font-semibold">
                    Xác thực email
                  </Button>
                </Form.Item>
              </Form>
            </>
          ) : null}

          {view === "forgot" ? (
            <>
              <Button
                type="link"
                icon={<ArrowLeftOutlined />}
                className="!mb-2 !-ml-2 !px-2 !text-slate-600 hover:!text-emerald-700"
                onClick={() => setView("login")}
              >
                Quay lại đăng nhập
              </Button>
              <Typography.Title level={4} className="!mb-1 !text-slate-900 !font-semibold">
                Quên mật khẩu
              </Typography.Title>
              <Typography.Paragraph type="secondary" className="!mb-6 !text-[0.9375rem]">
                Bước 1: nhận mã OTP qua email. Bước 2: nhập OTP và đặt mật khẩu mới.
              </Typography.Paragraph>
              <div className="space-y-8">
                <Form
                  layout="vertical"
                  requiredMark={false}
                  size="large"
                  onFinish={async (v: { email: string }) => {
                    try {
                      const r = await forgotPasswordRequest(v.email);
                      const fallback =
                        "Nếu email tồn tại trong hệ thống, mã OTP đã được gửi. Kiểm tra hộp thư.";
                      const text = r.message || fallback;
                      if (r.otp) {
                        message.success({ content: otpDevToastContent(text, r.otp), duration: 30 });
                      } else {
                        message.success(text);
                      }
                    } catch (e) {
                      message.error(getErrorMessage(e, "Không gửi được yêu cầu"));
                    }
                  }}
                >
                  <Typography.Text type="secondary" className="mb-3 block text-sm font-medium">
                    Bước 1 — Gửi OTP
                  </Typography.Text>
                  <Form.Item name="email" label={<span className="text-slate-700">Email</span>} rules={[{ required: true, type: "email" }]}>
                    <Input className="!rounded-[10px]" />
                  </Form.Item>
                  <Form.Item className="!mb-0">
                    <Button type="default" htmlType="submit" block className="!h-11 !rounded-xl !font-medium">
                      Gửi OTP
                    </Button>
                  </Form.Item>
                </Form>
                <Form
                  layout="vertical"
                  requiredMark={false}
                  size="large"
                  onFinish={async (v: { email: string; otp: string; newPassword: string }) => {
                    try {
                      await resetPasswordRequest(v.email, v.otp, v.newPassword);
                      message.success("Đổi mật khẩu thành công");
                      setView("login");
                    } catch (e) {
                      message.error(getErrorMessage(e, "Đặt lại thất bại"));
                    }
                  }}
                >
                  <Typography.Text type="secondary" className="mb-3 block text-sm font-medium">
                    Bước 2 — Đặt mật khẩu mới
                  </Typography.Text>
                  <Form.Item name="email" label={<span className="text-slate-700">Email</span>} rules={[{ required: true, type: "email" }]}>
                    <Input className="!rounded-[10px]" />
                  </Form.Item>
                  <Form.Item name="otp" label={<span className="text-slate-700">OTP</span>} rules={[{ required: true }]}>
                    <Input className="!rounded-[10px]" />
                  </Form.Item>
                  <Form.Item name="newPassword" label={<span className="text-slate-700">Mật khẩu mới</span>} rules={[{ required: true, min: 8 }]}>
                    <Input.Password className="!rounded-[10px]" />
                  </Form.Item>
                  <Form.Item className="!mb-0">
                    <Button type="primary" htmlType="submit" block className="!h-12 !rounded-xl !font-semibold">
                      Đặt lại mật khẩu
                    </Button>
                  </Form.Item>
                </Form>
              </div>
            </>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
