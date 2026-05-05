import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";
import { notificationService } from "./notification.service";
import type { PtBookingStatus } from "@prisma/client";

function ptStatusVi(s: PtBookingStatus) {
  switch (s) {
    case "PENDING":
      return "chờ xác nhận";
    case "CONFIRMED":
      return "đã xác nhận";
    case "REJECTED":
      return "bị từ chối";
    case "COMPLETED":
      return "đã hoàn thành";
    case "CANCELLED":
      return "đã hủy";
    default:
      return s;
  }
}

export class PtBookingService {
  async list(query: {
    page?: unknown;
    limit?: unknown;
    memberId?: string;
    trainerId?: string;
    status?: PtBookingStatus;
    search?: string;
    /** ISO — lọc theo thời điểm bắt đầu buổi PT (dùng cho lịch / báo cáo). */
    scheduledFrom?: Date;
    scheduledTo?: Date;
  }) {
    const { page, limit, skip } = parsePagination(query);
    const rangeWhere =
      query.scheduledFrom &&
      query.scheduledTo &&
      !Number.isNaN(query.scheduledFrom.getTime()) &&
      !Number.isNaN(query.scheduledTo.getTime())
        ? {
            scheduledStart: {
              gte: query.scheduledFrom,
              lte: query.scheduledTo,
            },
          }
        : {};
    const where = {
      ...(query.memberId ? { memberId: query.memberId } : {}),
      ...(query.trainerId ? { trainerId: query.trainerId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...rangeWhere,
      ...(query.search?.trim()
        ? {
            OR: [
              { member: { user: { fullName: { contains: query.search.trim() } } } },
              { trainer: { user: { fullName: { contains: query.search.trim() } } } },
            ],
          }
        : {}),
    };
    const orderBy =
      query.scheduledFrom && query.scheduledTo
        ? ({ scheduledStart: "asc" } as const)
        : ({ scheduledStart: "desc" } as const);
    const [items, total] = await Promise.all([
      prisma.ptBooking.findMany({
        where,
        skip,
        take: limit,
        include: {
          member: { include: { user: { select: { fullName: true } } } },
          trainer: { include: { user: { select: { fullName: true } } } },
        },
        orderBy,
      }),
      prisma.ptBooking.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const b = await prisma.ptBooking.findUnique({
      where: { id },
      include: { member: true, trainer: true, session: true },
    });
    if (!b) throw new AppError(404, "Không tìm thấy lịch PT", "NOT_FOUND");
    return b;
  }

  async create(data: {
    memberId: string;
    trainerId: string;
    scheduledStart: Date;
    scheduledEnd: Date;
    notes?: string;
  }) {
    const b = await prisma.ptBooking.create({
      data: {
        ...data,
        status: "PENDING",
      },
      include: {
        member: { include: { user: { select: { fullName: true } } } },
        trainer: { include: { user: { select: { fullName: true, id: true } } } },
      },
    });
    const when = new Date(b.scheduledStart).toLocaleString("vi-VN");
    void notificationService.sendSafe({
      userId: b.trainer.user.id,
      title: "Lịch PT mới",
      body: `${b.member.user.fullName} đặt buổi PT ${when}.${b.notes ? ` Ghi chú: ${b.notes}` : ""}`,
      type: "PT_REMINDER",
    });
    void notificationService.sendSafe({
      userId: b.member.userId,
      title: "Đã gửi yêu cầu tập PT",
      body: `Yêu cầu tập với HLV ${b.trainer.user.fullName} lúc ${when} đang chờ xác nhận.`,
      type: "PT_REMINDER",
    });
    return b;
  }

  async setStatus(id: string, status: PtBookingStatus) {
    await this.getById(id);
    const b = await prisma.ptBooking.update({
      where: { id },
      data: { status },
      include: {
        member: { include: { user: { select: { fullName: true } } } },
        trainer: { include: { user: { select: { fullName: true, id: true } } } },
      },
    });
    const when = new Date(b.scheduledStart).toLocaleString("vi-VN");
    const st = ptStatusVi(status);
    void notificationService.sendSafe({
      userId: b.member.userId,
      title: "Cập nhật lịch PT",
      body: `Buổi ${when} với HLV ${b.trainer.user.fullName}: ${st}.`,
      type: "PT_REMINDER",
    });
    if (
      status === "CONFIRMED" ||
      status === "COMPLETED" ||
      status === "CANCELLED" ||
      status === "REJECTED"
    ) {
      void notificationService.sendSafe({
        userId: b.trainer.user.id,
        title: "Cập nhật lịch PT",
        body: `Buổi ${when} với ${b.member.user.fullName}: ${st}.`,
        type: "PT_REMINDER",
      });
    }
    return b;
  }
}

export const ptBookingService = new PtBookingService();
