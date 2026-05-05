import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import type { Prisma } from "@prisma/client";

export class WorkoutPlanService {
  async listForMember(memberId: string) {
    return prisma.workoutPlan.findMany({
      where: { memberId },
      include: { trainer: { include: { user: { select: { fullName: true } } } } },
      orderBy: { updatedAt: "desc" },
    });
  }

  async create(data: { trainerId: string; memberId: string; title: string; content: Prisma.InputJsonValue }) {
    return prisma.workoutPlan.create({ data });
  }

  async getById(id: string) {
    const p = await prisma.workoutPlan.findUnique({ where: { id } });
    if (!p) throw new AppError(404, "Không tìm thấy kế hoạch tập", "NOT_FOUND");
    return p;
  }
}

export const workoutPlanService = new WorkoutPlanService();
