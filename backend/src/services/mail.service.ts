import nodemailer from "nodemailer";

/** Host mẫu / không tồn tại — không cố gửi để tránh lỗi DNS và log ồn ào khi dev. */
function isPlaceholderSmtpHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  if (!h) return true;
  if (h === "example.com" || h.endsWith(".example.com")) return true;
  if (h === "smtp.invalid" || h.endsWith(".invalid")) return true;
  return false;
}

let warnedPlaceholderHost = false;

function smtpConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim() ?? "";
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return false;
  if (isPlaceholderSmtpHost(host)) {
    if (process.env.NODE_ENV !== "production" && !warnedPlaceholderHost) {
      warnedPlaceholderHost = true;
      console.warn(
        `[mail] SMTP_HOST="${host}" là host mẫu / không hợp lệ — bỏ qua gửi email. ` +
          `Để trống SMTP khi dev: OTP chỉ ghi trong log server (không trả ra API). Cấu hình SMTP thật (Gmail App Password, v.v.) để gửi mail.`
      );
    }
    return false;
  }
  return true;
}

export function isSmtpConfigured(): boolean {
  return smtpConfigured();
}

export async function sendMail(options: { to: string; subject: string; text: string }): Promise<void> {
  if (!smtpConfigured()) {
    throw new Error("SMTP chưa cấu hình (SMTP_HOST / SMTP_USER / SMTP_PASS)");
  }
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass: process.env.SMTP_PASS!.trim(),
    },
    // Gmail / nhiều SMTP cổng 587 cần TLS sau STARTTLS
    ...(!secure && port === 587 ? { requireTLS: true } : {}),
  });
  const from = (process.env.SMTP_FROM || process.env.SMTP_USER)!.trim();
  await transporter.sendMail({
    from,
    to: options.to,
    subject: options.subject,
    text: options.text,
  });
}

export async function sendOtpEmail(to: string, subject: string, body: string): Promise<boolean> {
  if (!smtpConfigured()) return false;
  try {
    await sendMail({ to, subject, text: body });
    return true;
  } catch (e) {
    const isDev = process.env.NODE_ENV !== "production";
    const msg = e instanceof Error ? e.message : String(e);
    if (isDev) {
      console.warn(`[mail] Không gửi được email tới ${to}: ${msg}`);
    } else {
      console.error("[mail] Gửi email thất bại:", e);
    }
    return false;
  }
}
