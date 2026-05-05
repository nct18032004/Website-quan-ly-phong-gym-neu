import { prisma } from "../config/prisma";
import { parsePagination } from "../utils/pagination";

export class TrainerPayrollService {
  async list(query: {
    page?: unknown;
    limit?: unknown;
    year?: number;
    month?: number;
    trainerId?: string;
  }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.trainerId ? { trainerId: query.trainerId } : {}),
      ...(query.year ? { periodYear: query.year } : {}),
      ...(query.month ? { periodMonth: query.month } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.trainerPayroll.findMany({
        where,
        skip,
        take: limit,
        include: { trainer: { include: { user: { select: { fullName: true } } } } },
        orderBy: [{ periodYear: "desc" }, { periodMonth: "desc" }],
      }),
      prisma.trainerPayroll.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async upsertPeriod(data: {
    trainerId: string;
    periodYear: number;
    periodMonth: number;
    totalSessions: number;
    grossAmount: number;
    notes?: string;
  }) {
    return prisma.trainerPayroll.upsert({
      where: {
        trainerId_periodYear_periodMonth: {
          trainerId: data.trainerId,
          periodYear: data.periodYear,
          periodMonth: data.periodMonth,
        },
      },
      create: data,
      update: {
        totalSessions: data.totalSessions,
        grossAmount: data.grossAmount,
        notes: data.notes,
      },
    });
  }
}

export const trainerPayrollService = new TrainerPayrollService();
