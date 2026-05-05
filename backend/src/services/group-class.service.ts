import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";

export class GroupClassService {
  async list(query: {
    page?: unknown;
    limit?: unknown;
    activeOnly?: boolean;
    search?: string;
  }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.activeOnly ? { isActive: true } : {}),
      ...(query.search?.trim()
        ? { name: { contains: query.search.trim() } }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.groupClass.findMany({ where, skip, take: limit, orderBy: { name: "asc" } }),
      prisma.groupClass.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const g = await prisma.groupClass.findUnique({ where: { id } });
    if (!g) throw new AppError(404, "Không tìm thấy môn lớp", "NOT_FOUND");
    return g;
  }

  async create(data: {
    name: string;
    description?: string;
    defaultDurationMinutes: number;
  }) {
    return prisma.groupClass.create({ data });
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      defaultDurationMinutes: number;
      isActive: boolean;
    }>
  ) {
    await this.getById(id);
    return prisma.groupClass.update({ where: { id }, data });
  }
}

export const groupClassService = new GroupClassService();
