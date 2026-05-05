import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { nextInvoiceNumber } from "../utils/invoice.util";
import { parsePagination } from "../utils/pagination";
import type { InvoiceStatus } from "@prisma/client";

export class InvoiceService {
  async list(query: {
    page?: unknown;
    limit?: unknown;
    memberId?: string;
    status?: InvoiceStatus;
    search?: string;
  }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.memberId ? { memberId: query.memberId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { invoiceNumber: { contains: query.search.trim() } },
              {
                member: {
                  user: { fullName: { contains: query.search.trim() } },
                },
              },
              { member: { memberCode: { contains: query.search.trim() } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        include: { member: { include: { user: true } }, payments: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoice.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const inv = await prisma.invoice.findUnique({
      where: { id },
      include: { member: true, subscription: { include: { package: true } }, payments: true },
    });
    if (!inv) throw new AppError(404, "Không tìm thấy hóa đơn", "NOT_FOUND");
    return inv;
  }

  async createDraft(data: {
    memberId: string;
    subscriptionId?: string;
    subtotal: number;
    discountAmount?: number;
    taxAmount?: number;
    dueDate?: Date;
  }) {
    const discountAmount = data.discountAmount ?? 0;
    const taxAmount = data.taxAmount ?? 0;
    const totalAmount = data.subtotal - discountAmount + taxAmount;
    return prisma.invoice.create({
      data: {
        invoiceNumber: nextInvoiceNumber(),
        memberId: data.memberId,
        subscriptionId: data.subscriptionId,
        subtotal: data.subtotal,
        discountAmount,
        taxAmount,
        totalAmount,
        status: "PENDING",
        dueDate: data.dueDate ?? null,
      },
    });
  }
}

export const invoiceService = new InvoiceService();
