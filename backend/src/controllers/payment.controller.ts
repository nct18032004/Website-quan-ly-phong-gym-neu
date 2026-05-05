import type { Request, Response } from "express";
import { paymentService } from "../services/payment.service";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { flattenQueryParams } from "../services/vnpay.service";
import { isVnpayFullyConfigured } from "../utils/vnpay-config.util";
import type { PaymentStatus } from "@prisma/client";

function clientIp(req: Request): string {
  const xf = req.headers["x-forwarded-for"];
  if (typeof xf === "string" && xf.length > 0) {
    return xf.split(",")[0]!.trim();
  }
  const raw = req.socket.remoteAddress ?? "127.0.0.1";
  return raw.replace(/^::ffff:/, "");
}

export const paymentController = {
  listMine: asyncHandler(async (req: Request, res: Response) => {
    if (req.userRole !== "MEMBER") {
      throw new AppError(403, "Chỉ hội viên xem LSTT tại đây", "FORBIDDEN");
    }
    const member = await prisma.member.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    }
    const result = await paymentService.listForMember(member.id, {
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status as PaymentStatus | undefined,
    });
    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await paymentService.list({
      page: req.query.page,
      limit: req.query.limit,
      invoiceId: req.query.invoiceId as string | undefined,
      status: req.query.status as PaymentStatus | undefined,
    });
    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),

  payCash: asyncHandler(async (req: Request, res: Response) => {
    const { invoiceId, amount } = req.body as { invoiceId: string; amount: number };
    const p = await paymentService.recordCash(invoiceId, amount);
    res.status(201).json(ApiResponse.success(p, "Ghi nhận thanh toán tiền mặt"));
  }),

  payOnline: asyncHandler(async (req: Request, res: Response) => {
    const p = await paymentService.recordOnline(req.body);
    res.status(201).json(ApiResponse.success(p, "Ghi nhận thanh toán online"));
  }),

  /** Chỉ dùng trên môi trường phát triển — ghi nhận thanh toán không qua cổng VNPAY. */
  payOnlineSelf: asyncHandler(async (req: Request, res: Response) => {
    if (process.env.NODE_ENV === "production") {
      throw new AppError(
        403,
        "Thanh toán thử không khả dụng. Vui lòng dùng nút thanh toán VNPAY.",
        "FORBIDDEN"
      );
    }
    if (req.userRole !== "MEMBER") {
      throw new AppError(403, "Chỉ hội viên dùng thanh toán này", "FORBIDDEN");
    }
    const { invoiceId } = req.body as { invoiceId: string };
    const member = await prisma.member.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    }
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true, memberId: true, totalAmount: true, status: true },
    });
    if (!invoice || invoice.memberId !== member.id) {
      throw new AppError(403, "Không tìm thấy hóa đơn hoặc không thuộc tài khoản của bạn", "FORBIDDEN");
    }
    if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
      throw new AppError(400, "Hóa đơn không thể thanh toán", "INVALID_INVOICE");
    }
    const amount = Number(invoice.totalAmount);
    const p = await paymentService.recordOnline({
      invoiceId,
      amount,
      transactionRef: `VNPAY-SANDBOX-${Date.now()}`,
      gatewayPayload: {
        simulated: true,
        note: "Dev — ghi nhận nội bộ, không qua VNPAY",
      },
    });
    res.status(201).json(ApiResponse.success(p, "Thanh toán thành công"));
  }),

  createVnpay: asyncHandler(async (req: Request, res: Response) => {
    if (req.userRole !== "MEMBER") {
      throw new AppError(403, "Chỉ hội viên", "FORBIDDEN");
    }
    const { invoiceId } = req.body as { invoiceId: string };
    const member = await prisma.member.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    }
    const out = await paymentService.createVnpayRedirectForMember({
      memberId: member.id,
      invoiceId,
      clientIp: clientIp(req),
    });
    res.json(ApiResponse.success(out));
  }),

  /** Cho frontend biết VNPAY đã đủ biến môi trường hay chưa (không lộ secret). */
  vnpayStatus: asyncHandler(async (req: Request, res: Response) => {
    if (req.userRole !== "MEMBER") {
      throw new AppError(403, "Chỉ hội viên", "FORBIDDEN");
    }
    res.json(ApiResponse.success({ configured: isVnpayFullyConfigured() }));
  }),

  vnpayReturn: asyncHandler(async (req: Request, res: Response) => {
    const flat = flattenQueryParams(req.query as Record<string, unknown>);
    const result = await paymentService.applyVnpayGatewayQuery(flat);
    const frontend = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
    const params = new URLSearchParams();
    params.set("status", result.success ? "success" : "failed");
    if (result.invoiceNumber) params.set("invoice", result.invoiceNumber);
    params.set("code", result.rspCode);
    params.set("msg", result.message);
    res.redirect(`${frontend}/payment/vnpay/return?${params.toString()}`);
  }),

  vnpayIpn: asyncHandler(async (req: Request, res: Response) => {
    const flat = flattenQueryParams(req.query as Record<string, unknown>);
    const result = await paymentService.applyVnpayGatewayQuery(flat);
    res
      .status(200)
      .type("application/json")
      .send(JSON.stringify({ RspCode: result.rspCode, Message: result.message }));
  }),
};
