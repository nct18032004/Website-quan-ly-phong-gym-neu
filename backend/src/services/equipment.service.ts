import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";

export class EquipmentService {
  async list(query: { page?: unknown; limit?: unknown }) {
    const { page, limit, skip } = parsePagination(query);
    const [items, total] = await Promise.all([
      prisma.equipment.findMany({ skip, take: limit, orderBy: { name: "asc" } }),
      prisma.equipment.count(),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const e = await prisma.equipment.findUnique({ where: { id } });
    if (!e) throw new AppError(404, "Không tìm thấy thiết bị", "NOT_FOUND");
    return e;
  }

  async create(data: {
    name: string;
    serialNumber?: string;
    status: string;
    lastMaintenance?: Date;
    notes?: string;
  }) {
    return prisma.equipment.create({ data });
  }
}

export const equipmentService = new EquipmentService();
