import crypto from "crypto";

/**
 * Giống PHP `urlencode()` dùng trong tài liệu VNPAY (HMAC SHA512):
 * khoảng trắng → `+`, và mã hóa `! * ' ( )` mà `encodeURIComponent` bỏ qua (PHP vẫn mã hóa).
 */
export function vnpayEncodeForSign(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, "+")
    .replace(/!/g, "%21")
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/\*/g, "%2A");
}

/**
 * yyyyMMddHHmmss theo Asia/Ho_Chi_Minh (theo tài liệu VNPAY — GMT+7).
 */
export function vnpayFormatDateTimeVn(ms: number = Date.now()): string {
  const s = new Date(ms).toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const [date, time] = s.split(" ");
  if (!date || !time) return "";
  const [y, m, d] = date.split("-");
  const [h, min, sec] = time.split(":");
  return `${y}${m}${d}${h}${min}${sec.slice(0, 2)}`;
}

export function vnpayCreateDateVn(): string {
  return vnpayFormatDateTimeVn();
}

/** Thời điểm hết hạn thanh toán (phút) — VNPAY 2.1.0 yêu cầu vnp_ExpireDate. */
export function vnpayExpireDateVn(expireAfterMinutes = 15): string {
  return vnpayFormatDateTimeVn(Date.now() + expireAfterMinutes * 60_000);
}

/** Quy định VNPAY: mô tả không dấu, hạn chế ký tự đặc biệt. */
export function sanitizeVnpayOrderInfo(text: string, maxLen = 240): string {
  const t = text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\w\s\-.,/:]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.slice(0, maxLen);
}

/**
 * Chuỗi ký: sắp xếp key, loại hash; mỗi cặp key=value dùng giá trị đã encode (theo mẫu PHP chính thức VNPAY).
 */
export function buildVnpaySecureHash(params: Record<string, string>, secret: string): string {
  const sortedKeys = Object.keys(params)
    .filter((k) => k !== "vnp_SecureHash" && k !== "vnp_SecureHashType")
    .filter((k) => {
      const v = params[k];
      return v !== undefined && v !== null && String(v).length > 0;
    })
    .sort();
  const signData = sortedKeys.map((k) => `${vnpayEncodeForSign(k)}=${vnpayEncodeForSign(String(params[k]))}`).join("&");
  return crypto.createHmac("sha512", secret).update(signData, "utf-8").digest("hex");
}

export function verifyVnpaySignature(query: Record<string, string>, secret: string): boolean {
  const receivedRaw = query.vnp_SecureHash?.trim();
  if (!receivedRaw) return false;

  /** Chỉ tham số `vnp_*` tham gia chữ ký; bỏ qua query thừa (tracking, v.v.). */
  const forSign: Record<string, string> = {};
  for (const [k, v] of Object.entries(query)) {
    if (!k.startsWith("vnp_")) continue;
    if (k === "vnp_SecureHash" || k === "vnp_SecureHashType") continue;
    if (v === undefined || v === null || String(v).length === 0) continue;
    forSign[k] = String(v);
  }

  const computed = buildVnpaySecureHash(forSign, secret);
  const received = receivedRaw.toLowerCase();
  const expected = computed.toLowerCase();
  if (received.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(received, "utf-8"), Buffer.from(expected, "utf-8"));
  } catch {
    return false;
  }
}

export function buildVnpayPaymentUrl(opts: {
  paymentBaseUrl: string;
  tmnCode: string;
  secret: string;
  amountVnd: number;
  txnRef: string;
  orderInfo: string;
  returnUrl: string;
  ipAddr: string;
}): string {
  const amountCents = Math.round(Number(opts.amountVnd) * 100);
  const orderSafe = sanitizeVnpayOrderInfo(opts.orderInfo);
  const params: Record<string, string> = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: opts.tmnCode,
    vnp_Amount: String(amountCents),
    vnp_CurrCode: "VND",
    vnp_TxnRef: opts.txnRef,
    vnp_OrderInfo: orderSafe,
    vnp_OrderType: "other",
    vnp_Locale: "vn",
    vnp_ReturnUrl: opts.returnUrl,
    vnp_IpAddr: opts.ipAddr.replace(/^::ffff:/i, "").slice(0, 64),
    vnp_CreateDate: vnpayCreateDateVn(),
    vnp_ExpireDate: vnpayExpireDateVn(15),
  };
  params.vnp_SecureHash = buildVnpaySecureHash(params, opts.secret);
  const base = opts.paymentBaseUrl.includes("?")
    ? opts.paymentBaseUrl.split("?")[0]
    : opts.paymentBaseUrl;
  const qs = Object.keys(params)
    .sort()
    .map((k) => `${vnpayEncodeForSign(k)}=${vnpayEncodeForSign(params[k])}`)
    .join("&");
  return `${base}?${qs}`;
}

export function flattenQueryParams(query: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) out[k] = String(v[0]);
    else out[k] = String(v);
  }
  return out;
}
