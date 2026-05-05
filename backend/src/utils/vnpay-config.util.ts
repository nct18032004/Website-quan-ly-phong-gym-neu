import { API_PREFIX } from "./constants";

/** Đường dẫn callback return trên backend (VNPAY redirect trình duyệt tới đây). */
export const VNPAY_RETURN_PATH = `${API_PREFIX}/payments/vnpay/return`;

/**
 * URL đầy đủ mà VNPAY dùng làm vnp_ReturnUrl.
 * Ưu tiên: VNPAY_BACKEND_RETURN_URL → URL backend trong VNPAY_RETURN_URL (nếu trỏ /api/.../return) → BACKEND_PUBLIC_URL → dev: localhost.
 */
export function resolveVnpayReturnUrl(): string | undefined {
  const explicit = process.env.VNPAY_BACKEND_RETURN_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  const misnamed = process.env.VNPAY_RETURN_URL?.trim();
  if (misnamed) {
    try {
      const u = new URL(misnamed);
      const p = u.pathname;
      if (p.includes("/payments/vnpay/return") && p.includes("/api/")) {
        return misnamed.replace(/\/$/, "");
      }
    } catch {
      /* không phải URL hợp lệ */
    }
  }

  const base =
    process.env.BACKEND_PUBLIC_URL?.trim() ||
    process.env.API_PUBLIC_URL?.trim() ||
    process.env.SERVER_PUBLIC_URL?.trim();
  if (base) {
    return `${base.replace(/\/$/, "")}${VNPAY_RETURN_PATH}`;
  }

  if (process.env.NODE_ENV !== "production") {
    const port = process.env.PORT?.trim() || "4000";
    return `http://127.0.0.1:${port}${VNPAY_RETURN_PATH}`;
  }

  return undefined;
}

export function isVnpayFullyConfigured(): boolean {
  const secret = process.env.VNPAY_HASH_SECRET?.trim();
  const tmn = process.env.VNPAY_TMN_CODE?.trim();
  const paymentBaseUrl = process.env.VNPAY_URL?.trim();
  const returnUrl = resolveVnpayReturnUrl();
  return !!(secret && tmn && paymentBaseUrl && returnUrl);
}
