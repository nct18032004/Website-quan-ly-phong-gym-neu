import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { todayYmdVietnam } from "./member-package-group-access.service";
import { notificationService } from "./notification.service";
import { nextInvoiceNumber } from "../utils/invoice.util";
import { parsePagination } from "../utils/pagination";
import type { PaymentMethod, SubscriptionStatus } from "@prisma/client";

function startOfLocalDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export class MemberSubscriptionService {
  async create(
    data: { memberId: string; packageId: string; discountCode?: string },
    opts?: { activateImmediately?: boolean; paymentMethod?: PaymentMethod }
  ) {
    const member = await prisma.member.findUnique({ where: { id: data.memberId } });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");

    const pkg = await prisma.membershipPackage.findUnique({ where: { id: data.packageId } });
    if (!pkg || !pkg.isActive) {
      throw new AppError(400, "Gói tập không khả dụng", "INVALID_PACKAGE");
    }

    const todayVn = new Date(`${todayYmdVietnam()}T00:00:00.000Z`);

    const pendingSamePackage = await prisma.memberSubscription.findFirst({
      where: {
        memberId: data.memberId,
        packageId: data.packageId,
        status: "PENDING_PAYMENT",
      },
      include: { package: { select: { name: true } } },
    });
    if (pendingSamePackage) {
      throw new AppError(
        409,
        `Bạn đã có đăng ký gói "${pkg.name}" đang chờ thanh toán. Hoàn tất thanh toán hoặc liên hệ lễ tân trước khi tạo thêm đăng ký cùng gói.`,
        "SUBSCRIPTION_PENDING_PAYMENT"
      );
    }

    const activeSamePackage = await prisma.memberSubscription.findFirst({
      where: {
        memberId: data.memberId,
        packageId: data.packageId,
        status: { in: ["ACTIVE", "SUSPENDED"] },
        endDate: { gte: todayVn },
      },
      include: { package: { select: { name: true } } },
    });
    if (activeSamePackage) {
      const until = activeSamePackage.endDate.toLocaleDateString("vi-VN");
      throw new AppError(
        409,
        `Bạn đang có gói "${activeSamePackage.package.name}" (cùng loại gói này) còn hiệu lực đến ${until}. Không thể đăng ký trùng cùng một gói trong lúc gói đó còn hạn — có thể đăng ký gói khác nếu cần.`,
        "SUBSCRIPTION_SAME_PACKAGE_ACTIVE"
      );
    }

    let discountCodeId: string | null = null;
    let discountAmount = 0;
    const subtotal = Number(pkg.price);

    if (data.discountCode?.trim()) {
      const code = data.discountCode.trim().toUpperCase();
      const dc = await prisma.discountCode.findFirst({
        where: {
          code,
          isActive: true,
          validFrom: { lte: new Date() },
          validTo: { gte: new Date() },
        },
      });
      if (!dc) {
        throw new AppError(400, "Mã giảm giá không hợp lệ", "INVALID_DISCOUNT");
      }
      if (dc.maxUses != null && dc.usedCount >= dc.maxUses) {
        throw new AppError(400, "Mã giảm giá đã hết lượt", "DISCOUNT_EXHAUSTED");
      }
      discountCodeId = dc.id;
      if (dc.isPercent) {
        discountAmount = Math.round((subtotal * Number(dc.value)) / 100 * 100) / 100;
      } else {
        discountAmount = Number(dc.value);
      }
    }

    const totalAmount = Math.max(0, subtotal - discountAmount);
    const activateImmediately = !!opts?.activateImmediately;
    const paymentMethod: PaymentMethod = opts?.paymentMethod ?? "CASH";
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + pkg.durationDays);

    const result = await prisma.$transaction(async (tx) => {
      const sub = await tx.memberSubscription.create({
        data: {
          memberId: data.memberId,
          packageId: data.packageId,
          discountCodeId,
          startDate: start,
          endDate: end,
          status: activateImmediately ? "ACTIVE" : "PENDING_PAYMENT",
          remainingPtSessions: pkg.ptSessionsIncluded,
        },
        include: { package: true, discountCode: true },
      });

      if (discountCodeId) {
        await tx.discountCode.update({
          where: { id: discountCodeId },
          data: { usedCount: { increment: 1 } },
        });
      }

      const inv = await tx.invoice.create({
        data: {
          invoiceNumber: nextInvoiceNumber(),
          memberId: data.memberId,
          subscriptionId: sub.id,
          subtotal,
          discountAmount,
          taxAmount: 0,
          totalAmount,
          status: activateImmediately ? "PAID" : "PENDING",
        },
      });

      if (activateImmediately) {
        await tx.payment.create({
          data: {
            invoiceId: inv.id,
            amount: totalAmount,
            method: paymentMethod,
            status: "COMPLETED",
            paidAt: new Date(),
          },
        });
      }

      return { subscription: sub, invoice: inv };
    });

    const totalFmt = new Intl.NumberFormat("vi-VN").format(Number(result.invoice.totalAmount));
    void notificationService.sendSafe({
      userId: member.userId,
      title: "Đăng ký gói tập",
      body: activateImmediately
        ? `Bạn đã được tạo gói "${pkg.name}" và kích hoạt ngay. Hóa đơn ${result.invoice.invoiceNumber} đã ghi nhận thanh toán ${totalFmt}₫ (hết hạn ${end.toLocaleDateString("vi-VN")}).`
        : `Bạn đã tạo đăng ký gói "${pkg.name}". Hóa đơn ${result.invoice.invoiceNumber} — số tiền ${totalFmt}₫. Vui lòng thanh toán để kích hoạt gói (hết hạn ${end.toLocaleDateString("vi-VN")}).`,
      type: "PAYMENT",
    });

    return result;
  }

  async listForMember(memberId: string, query: { page?: unknown; limit?: unknown }) {
    const { page, limit, skip } = parsePagination(query);
    const where = { memberId };
    const [raw, total] = await Promise.all([
      prisma.memberSubscription.findMany({
        where,
        skip,
        take: limit,
        include: {
          package: true,
          discountCode: true,
          invoices: {
            where: { status: "PENDING" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              invoiceNumber: true,
              totalAmount: true,
              status: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.memberSubscription.count({ where }),
    ]);
    const items = raw.map(({ invoices, ...rest }) => {
      const inv = invoices[0];
      return {
        ...rest,
        pendingInvoice: inv
          ? {
              id: inv.id,
              invoiceNumber: inv.invoiceNumber,
              totalAmount: inv.totalAmount,
              status: inv.status,
            }
          : null,
      };
    });
    return { items, total, page, limit };
  }

  async listAll(query: {
    page?: unknown;
    limit?: unknown;
    status?: SubscriptionStatus;
    search?: string;
  }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { member: { memberCode: { contains: query.search.trim() } } },
              { member: { user: { fullName: { contains: query.search.trim() } } } },
              { package: { name: { contains: query.search.trim() } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.memberSubscription.findMany({
        where,
        skip,
        take: limit,
        include: {
          member: { include: { user: { select: { fullName: true, email: true } } } },
          package: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.memberSubscription.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const sub = await prisma.memberSubscription.findUnique({
      where: { id },
      include: { package: true, member: true, discountCode: true },
    });
    if (!sub) throw new AppError(404, "Không tìm thấy đăng ký", "NOT_FOUND");
    return sub;
  }
}

export const memberSubscriptionService = new MemberSubscriptionService();
