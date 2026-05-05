import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";

export class DiscountCodeService {
  async list(query: { page?: unknown; limit?: unknown; search?: string }) {
    const { page, limit, skip } = parsePagination(query);
    const where = query.search?.trim()
      ? { code: { contains: query.search.trim() } }
      : {};
    const [items, total] = await Promise.all([
      prisma.discountCode.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.discountCode.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const d = await prisma.discountCode.findUnique({ where: { id } });
    if (!d) throw new AppError(404, "Không tìm thấy mã giảm giá", "NOT_FOUND");
    return d;
  }

  async create(data: {
    code: string;
    isPercent: boolean;
    value: number;
    validFrom: Date;
    validTo: Date;
    maxUses?: number | null;
  }) {
    return prisma.discountCode.create({
      data: {
        code: data.code.toUpperCase(),
        isPercent: data.isPercent,
        value: data.value,
        validFrom: data.validFrom,
        validTo: data.validTo,
        maxUses: data.maxUses ?? null,
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      isPercent: boolean;
      value: number;
      validFrom: Date;
      validTo: Date;
      maxUses: number | null;
      isActive: boolean;
    }>
  ) {
    await this.getById(id);
    return prisma.discountCode.update({ where: { id }, data });
  }
}

export const discountCodeService = new DiscountCodeService();
