import crypto from "crypto";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";
import { notificationService } from "./notification.service";
import {
  buildVnpayPaymentUrl,
  verifyVnpaySignature,
} from "./vnpay.service";
import { resolveVnpayReturnUrl } from "../utils/vnpay-config.util";
import type { PaymentStatus } from "@prisma/client";

async function notifyMemberAfterInvoicePaid(invoiceId: string) {
  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      member: { select: { userId: true } },
      subscription: { include: { package: { select: { name: true } } } },
    },
  });
  if (!inv?.member) return;
  const pkgName = inv.subscription?.package?.name ?? "gói tập";
  const amount = new Intl.NumberFormat("vi-VN").format(Number(inv.totalAmount));
  void notificationService.sendSafe({
    userId: inv.member.userId,
    title: "Thanh toán thành công",
    body: `Hóa đơn ${inv.invoiceNumber} đã thanh toán ${amount}₫. Gói "${pkgName}" đã được kích hoạt (nếu có). Cảm ơn bạn!`,
    type: "PAYMENT",
  });
}

export class PaymentService {
  async list(query: {
    page?: unknown;
    limit?: unknown;
    invoiceId?: string;
    status?: PaymentStatus;
  }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.invoiceId ? { invoiceId: query.invoiceId } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take: limit,
        include: { invoice: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async listForMember(
    memberId: string,
    query: { page?: unknown; limit?: unknown; status?: PaymentStatus }
  ) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      invoice: { memberId },
      ...(query.status ? { status: query.status } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take: limit,
        include: {
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              totalAmount: true,
              status: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async recordCash(invoiceId: string, amount: number) {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { subscription: true },
    });
    if (!invoice) throw new AppError(404, "Không tìm thấy hóa đơn", "NOT_FOUND");
    if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
      throw new AppError(400, "Hóa đơn không thể thanh toán", "INVALID_INVOICE");
    }
    const expected = Number(invoice.totalAmount);
    if (Math.abs(Number(amount) - expected) > 0.009) {
      throw new AppError(400, `Số tiền phải bằng ${expected}`, "AMOUNT_MISMATCH");
    }
    const payment = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          invoiceId,
          amount,
          method: "CASH",
          status: "COMPLETED",
          paidAt: new Date(),
        },
      });
      await tx.invoice.update({
        where: { id: invoiceId },
        data: { status: "PAID" },
      });
      if (invoice.subscriptionId && invoice.subscription?.status === "PENDING_PAYMENT") {
        await tx.memberSubscription.update({
          where: { id: invoice.subscriptionId },
          data: { status: "ACTIVE" },
        });
      }
      return p;
    });
    void notifyMemberAfterInvoicePaid(invoiceId);
    return payment;
  }

  /** Ghi nhận thanh toán online (VNPAY callback sẽ gọi logic tương tự) */
  async recordOnline(data: {
    invoiceId: string;
    amount: number;
    transactionRef?: string;
    gatewayPayload?: object;
  }) {
    const invoice = await prisma.invoice.findUnique({
      where: { id: data.invoiceId },
      include: { subscription: true },
    });
    if (!invoice) throw new AppError(404, "Không tìm thấy hóa đơn", "NOT_FOUND");
    if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
      throw new AppError(400, "Hóa đơn không thể thanh toán", "INVALID_INVOICE");
    }
    const expected = Number(invoice.totalAmount);
    if (Math.abs(Number(data.amount) - expected) > 0.009) {
      throw new AppError(400, `Số tiền phải bằng ${expected}`, "AMOUNT_MISMATCH");
    }
    const payment = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          invoiceId: data.invoiceId,
          amount: data.amount,
          method: "VNPAY",
          status: "COMPLETED",
          transactionRef: data.transactionRef,
          gatewayPayload: data.gatewayPayload as object | undefined,
          paidAt: new Date(),
        },
      });
      await tx.invoice.update({
        where: { id: data.invoiceId },
        data: { status: "PAID" },
      });
      if (invoice.subscriptionId && invoice.subscription?.status === "PENDING_PAYMENT") {
        await tx.memberSubscription.update({
          where: { id: invoice.subscriptionId },
          data: { status: "ACTIVE" },
        });
      }
      return p;
    });
    void notifyMemberAfterInvoicePaid(data.invoiceId);
    return payment;
  }

  /**
   * Tạo bản ghi thanh toán VNPAY (PENDING) + URL redirect sandbox/production.
   */
  async createVnpayRedirectForMember(opts: {
    memberId: string;
    invoiceId: string;
    clientIp: string;
  }) {
    const secret = process.env.VNPAY_HASH_SECRET?.trim();
    const tmn = process.env.VNPAY_TMN_CODE?.trim();
    const paymentBaseUrl = process.env.VNPAY_URL?.trim();
    const returnBackend = resolveVnpayReturnUrl();
    if (!secret || !tmn || !paymentBaseUrl || !returnBackend) {
      throw new AppError(
        503,
        "Chưa đủ cấu hình thanh toán VNPAY. Cần VNPAY_TMN_CODE, VNPAY_HASH_SECRET, VNPAY_URL và URL return backend (VNPAY_BACKEND_RETURN_URL hoặc BACKEND_PUBLIC_URL). Trên máy dev có thể bỏ qua return nếu chạy backend cổng PORT mặc định.",
        "VNPAY_NOT_CONFIGURED"
      );
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: opts.invoiceId },
      include: {
        member: { select: { userId: true } },
        subscription: { include: { package: { select: { name: true } } } },
      },
    });
    if (!invoice || invoice.memberId !== opts.memberId) {
      throw new AppError(403, "Hóa đơn không hợp lệ", "FORBIDDEN");
    }
    if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
      throw new AppError(400, "Hóa đơn không thể thanh toán", "INVALID_INVOICE");
    }

    await prisma.payment.deleteMany({
      where: {
        invoiceId: opts.invoiceId,
        status: "PENDING",
        method: "VNPAY",
      },
    });

    const txnRef = `NEU${Date.now().toString(36)}${crypto.randomBytes(6).toString("hex")}`.slice(0, 100);
    const amountVnd = Number(invoice.totalAmount);
    await prisma.payment.create({
      data: {
        invoiceId: opts.invoiceId,
        amount: amountVnd,
        method: "VNPAY",
        status: "PENDING",
        transactionRef: txnRef,
      },
    });

    void notificationService.sendSafe({
      userId: invoice.member.userId,
      title: "Thanh toán VNPAY",
      body: `Đã mở phiên thanh toán cho hóa đơn ${invoice.invoiceNumber} (${invoice.subscription?.package?.name ?? "gói tập"}). Vui lòng hoàn tất trên cổng VNPAY.`,
      type: "PAYMENT",
    });

    const orderInfo = `Thanh toan ${invoice.invoiceNumber} ${invoice.subscription?.package?.name ?? ""}`.slice(
      0,
      240
    );
    const url = buildVnpayPaymentUrl({
      paymentBaseUrl,
      tmnCode: tmn,
      secret,
      amountVnd,
      txnRef,
      orderInfo,
      returnUrl: returnBackend,
      ipAddr: opts.clientIp,
    });

    return { paymentUrl: url, txnRef };
  }

  /**
   * Xử lý query VNPAY (return / IPN). Idempotent nếu đã COMPLETED.
   */
  async applyVnpayGatewayQuery(flat: Record<string, string>): Promise<{
    success: boolean;
    rspCode: string;
    message: string;
    invoiceNumber?: string;
  }> {
    const secret = process.env.VNPAY_HASH_SECRET?.trim();
    if (!secret) {
      return { success: false, rspCode: "99", message: "Hệ thống chưa cấu hình thanh toán." };
    }
    if (!verifyVnpaySignature(flat, secret)) {
      return { success: false, rspCode: "97", message: "Chữ ký giao dịch không hợp lệ." };
    }

    const txnRef = flat.vnp_TxnRef;
    if (!txnRef) {
      return { success: false, rspCode: "01", message: "Thiếu mã tham chiếu giao dịch." };
    }

    const payment = await prisma.payment.findFirst({
      where: { transactionRef: txnRef, method: "VNPAY" },
      include: {
        invoice: { include: { subscription: true } },
      },
    });
    if (!payment) {
      return { success: false, rspCode: "01", message: "Không tìm thấy giao dịch thanh toán." };
    }

    const payloadObj = Object.fromEntries(
      Object.entries(flat).filter(([k]) => k.startsWith("vnp_"))
    ) as object;

    if (payment.status === "COMPLETED") {
      return {
        success: true,
        rspCode: "00",
        message: "Giao dịch đã được xác nhận trước đó.",
        invoiceNumber: payment.invoice.invoiceNumber,
      };
    }

    const responseCode = flat.vnp_ResponseCode ?? "";
    const transactionStatus = flat.vnp_TransactionStatus ?? "";
    const vnpAmount = Number(flat.vnp_Amount);
    const expectedCents = Math.round(Number(payment.invoice.totalAmount) * 100);
    if (!Number.isFinite(vnpAmount) || vnpAmount !== expectedCents) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          gatewayPayload: { ...payloadObj, reason: "AMOUNT_MISMATCH" },
        },
      });
      return { success: false, rspCode: "04", message: "Số tiền giao dịch không khớp hóa đơn." };
    }

    if (responseCode !== "00" || transactionStatus !== "00") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          gatewayPayload: payloadObj,
        },
      });
      return {
        success: false,
        rspCode: "00",
        message: `Giao dịch không thành công (${responseCode})`,
        invoiceNumber: payment.invoice.invoiceNumber,
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "COMPLETED",
          paidAt: new Date(),
          gatewayPayload: payloadObj,
        },
      });
      await tx.invoice.update({
        where: { id: payment.invoiceId },
        data: { status: "PAID" },
      });
      const sub = payment.invoice.subscription;
      if (sub && sub.status === "PENDING_PAYMENT") {
        await tx.memberSubscription.update({
          where: { id: sub.id },
          data: { status: "ACTIVE" },
        });
      }
    });

    void notifyMemberAfterInvoicePaid(payment.invoiceId);

    return {
      success: true,
      rspCode: "00",
      message: "Thanh toán đã được ghi nhận.",
      invoiceNumber: payment.invoice.invoiceNumber,
    };
  }
}

export const paymentService = new PaymentService();
