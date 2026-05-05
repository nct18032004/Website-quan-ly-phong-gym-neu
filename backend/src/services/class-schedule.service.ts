import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";
import type { ClassScheduleStatus } from "@prisma/client";

export class ClassScheduleService {
  async list(query: {
    page?: unknown;
    limit?: unknown;
    from?: Date;
    to?: Date;
    status?: ClassScheduleStatus;
    search?: string;
    /** Khi có (ví dụ hội viên), chỉ trả lịch của các môn được gói cho phép. */
    groupClassIds?: string[];
  }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.groupClassIds?.length
        ? { groupClassId: { in: query.groupClassIds } }
        : {}),
      ...(query.from && query.to
        ? { startTime: { gte: query.from, lte: query.to } }
        : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { roomName: { contains: query.search.trim() } },
              { groupClass: { name: { contains: query.search.trim() } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.classSchedule.findMany({
        where,
        skip,
        take: limit,
        include: {
          groupClass: true,
          trainer: { include: { user: { select: { fullName: true } } } },
          _count: { select: { enrollments: true } },
        },
        orderBy: { startTime: "asc" },
      }),
      prisma.classSchedule.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async listForTrainer(trainerId: string, from?: Date, to?: Date) {
    const where = {
      trainerId,
      ...(from && to ? { startTime: { gte: from, lte: to } } : {}),
    };
    return prisma.classSchedule.findMany({
      where,
      orderBy: { startTime: "asc" },
      include: {
        groupClass: true,
        enrollments: {
          where: { status: { in: ["ENROLLED", "ATTENDED"] } },
          include: {
            member: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
            checkInRequest: true,
          },
        },
      },
    });
  }

  async getById(id: string) {
    const s = await prisma.classSchedule.findUnique({
      where: { id },
      include: {
        groupClass: true,
        trainer: { include: { user: true } },
        enrollments: { include: { member: { include: { user: true } } } },
      },
    });
    if (!s) throw new AppError(404, "Không tìm thấy lịch lớp", "NOT_FOUND");
    return s;
  }

  async create(data: {
    groupClassId: string;
    trainerId?: string | null;
    roomName: string;
    startTime: Date;
    endTime: Date;
    maxCapacity: number;
    minCapacity?: number;
  }) {
    return prisma.classSchedule.create({
      data: {
        groupClassId: data.groupClassId,
        trainerId: data.trainerId ?? null,
        roomName: data.roomName,
        startTime: data.startTime,
        endTime: data.endTime,
        maxCapacity: data.maxCapacity,
        minCapacity: data.minCapacity ?? 1,
        status: "SCHEDULED",
      },
    });
  }

  async cancel(id: string, reason?: string) {
    await this.getById(id);
    return prisma.classSchedule.update({
      where: { id },
      data: { status: "CANCELLED", cancelReason: reason ?? null },
    });
  }

  async update(
    id: string,
    data: {
      roomName?: string;
      startTime?: Date;
      endTime?: Date;
      maxCapacity?: number;
      minCapacity?: number;
    }
  ) {
    const s = await this.getById(id);
    if (s.status !== "SCHEDULED") {
      throw new AppError(400, "Chỉ cập nhật được buổi đang ở trạng thái đã lên lịch", "INVALID_STATUS");
    }
    if (data.startTime && data.endTime && data.endTime <= data.startTime) {
      throw new AppError(400, "Thời kết thúc phải sau thời bắt đầu", "INVALID_RANGE");
    }
    return prisma.classSchedule.update({
      where: { id },
      data: {
        ...(data.roomName !== undefined ? { roomName: data.roomName.trim() } : {}),
        ...(data.startTime ? { startTime: data.startTime } : {}),
        ...(data.endTime ? { endTime: data.endTime } : {}),
        ...(data.maxCapacity !== undefined ? { maxCapacity: data.maxCapacity } : {}),
        ...(data.minCapacity !== undefined ? { minCapacity: data.minCapacity } : {}),
      },
      include: {
        groupClass: true,
        trainer: { include: { user: { select: { fullName: true } } } },
        _count: { select: { enrollments: true } },
      },
    });
  }
}

export const classScheduleService = new ClassScheduleService();
