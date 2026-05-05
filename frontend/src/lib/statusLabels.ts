import dayjs from "dayjs";

/** Nhãn tiếng Việt cho mã enum từ API (Prisma). */

function mapOrCode(labels: Record<string, string>, code: string | null | undefined): string {
  if (code == null || code === "") return "—";
  return labels[code] ?? code;
}

export function subscriptionStatusLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      PENDING_PAYMENT: "Chờ thanh toán",
      ACTIVE: "Đang hiệu lực",
      EXPIRED: "Hết hạn",
      CANCELLED: "Đã hủy",
      SUSPENDED: "Tạm ngưng",
    },
    code
  );
}

/**
 * Một số dữ liệu có thể chưa được job đồng bộ trạng thái (ACTIVE → EXPIRED).
 * UI nên hiển thị EXPIRED nếu đã qua `endDate` (tính đến hết ngày).
 */
export function effectiveSubscriptionStatus(
  status: string | null | undefined,
  endDate: string | Date | null | undefined
): string | null | undefined {
  if (!status) return status;
  if (status !== "ACTIVE" && status !== "SUSPENDED") return status;
  if (!endDate) return status;
  const end = dayjs(endDate).endOf("day");
  if (!end.isValid()) return status;
  return end.isBefore(dayjs()) ? "EXPIRED" : status;
}

export function classScheduleStatusLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      SCHEDULED: "Đã lên lịch",
      CANCELLED: "Đã hủy",
      COMPLETED: "Đã kết thúc",
    },
    code
  );
}

export function ptBookingStatusLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      PENDING: "Chờ xác nhận",
      CONFIRMED: "Đã xác nhận",
      REJECTED: "Đã từ chối",
      COMPLETED: "Hoàn thành",
      CANCELLED: "Đã hủy",
    },
    code
  );
}

export function invoiceStatusLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      DRAFT: "Nháp",
      PENDING: "Chờ thanh toán",
      PAID: "Đã thanh toán",
      PARTIAL: "Thanh toán một phần",
      REFUNDED: "Đã hoàn tiền",
      CANCELLED: "Đã hủy",
    },
    code
  );
}

export function paymentStatusLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      PENDING: "Đang chờ",
      COMPLETED: "Thành công",
      FAILED: "Thất bại",
      REFUNDED: "Đã hoàn tiền",
    },
    code
  );
}

export function enrollmentStatusLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      ENROLLED: "Đã đăng ký",
      CANCELLED: "Đã hủy",
      ATTENDED: "Đã tham gia",
      NO_SHOW: "Vắng mặt",
    },
    code
  );
}

export function articleStatusLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      DRAFT: "Bản nháp",
      PUBLISHED: "Đã xuất bản",
    },
    code
  );
}

export function userRoleLabelVi(role: string | null | undefined): string {
  return mapOrCode(
    {
      ADMIN: "Quản trị viên",
      STAFF: "Nhân viên",
      TRAINER: "Huấn luyện viên",
      MEMBER: "Hội viên",
    },
    role
  );
}

export function notificationTypeLabelVi(t: string | null | undefined): string {
  return mapOrCode(
    {
      SYSTEM: "Hệ thống",
      RENEWAL: "Gia hạn",
      CLASS_REMINDER: "Nhắc lớp",
      PT_REMINDER: "Nhắc PT",
      PAYMENT: "Thanh toán",
    },
    t
  );
}

export function paymentMethodLabelVi(m: string | null | undefined): string {
  return mapOrCode(
    {
      CASH: "Tiền mặt",
      BANK_TRANSFER: "Chuyển khoản",
      VNPAY: "VNPAY",
      OTHER: "Khác",
    },
    m
  );
}

export function packageTypeLabelVi(code: string | null | undefined): string {
  return mapOrCode(
    {
      DAY_PASS: "Vé ngày",
      MONTHLY: "Tháng",
      QUARTERLY: "3 tháng",
      SEMI_ANNUAL: "6 tháng",
      ANNUAL: "Năm",
      PT_PACKAGE: "Gói PT",
      GROUP_CLASS_PACKAGE: "Lớp nhóm",
      CUSTOM: "Tuỳ chỉnh",
    },
    code
  );
}

export function myScheduleItemStatusLabel(kind: "CLASS" | "PT", status: string): string {
  return kind === "CLASS" ? classScheduleStatusLabelVi(status) : ptBookingStatusLabelVi(status);
}

export const PT_BOOKING_STATUS_VALUES = ["PENDING", "CONFIRMED", "REJECTED", "COMPLETED", "CANCELLED"] as const;

export function ptBookingStatusSelectOptions(): { value: string; label: string }[] {
  return PT_BOOKING_STATUS_VALUES.map((v) => ({ value: v, label: ptBookingStatusLabelVi(v) }));
}
