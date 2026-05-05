import { prisma } from "../config/prisma";
import { parsePagination } from "../utils/pagination";

function computeBmi(weightKg: number, heightCm: number): number {
  const h = heightCm / 100;
  return Math.round((weightKg / (h * h)) * 100) / 100;
}

export class BodyMetricService {
  async list(memberId: string, query: { page?: unknown; limit?: unknown }) {
    const { page, limit, skip } = parsePagination(query);
    const where = { memberId };
    const [items, total] = await Promise.all([
      prisma.bodyMetric.findMany({
        where,
        skip,
        take: limit,
        orderBy: { recordedAt: "desc" },
      }),
      prisma.bodyMetric.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async create(data: {
    memberId: string;
    weightKg?: number | null;
    heightCm?: number | null;
    recordedAt: Date;
    note?: string;
  }) {
    let bmi: number | null = null;
    if (data.weightKg != null && data.heightCm != null && data.heightCm > 0) {
      bmi = computeBmi(Number(data.weightKg), Number(data.heightCm));
    }
    return prisma.bodyMetric.create({
      data: {
        memberId: data.memberId,
        weightKg: data.weightKg ?? null,
        heightCm: data.heightCm ?? null,
        bmi,
        recordedAt: data.recordedAt,
        note: data.note,
      },
    });
  }
}

export const bodyMetricService = new BodyMetricService();
