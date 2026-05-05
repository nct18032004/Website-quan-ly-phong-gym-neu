import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";

export class PackageTrainerAssignmentService {
  async listByPackage(packageId: string) {
    return prisma.packageTrainerAssignment.findMany({
      where: { packageId },
      include: {
        trainer: {
          include: { user: { select: { id: true, fullName: true, email: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  /** Gói tập admin đã gán cho HLV (đọc bởi chính HLV). */
  async listForTrainer(trainerId: string) {
    return prisma.packageTrainerAssignment.findMany({
      where: { trainerId },
      include: {
        package: {
          select: {
            id: true,
            name: true,
            slug: true,
            packageType: true,
            ptSessionsIncluded: true,
            includesGroupClasses: true,
            isActive: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async assign(packageId: string, trainerId: string) {
    const pkg = await prisma.membershipPackage.findUnique({ where: { id: packageId } });
    if (!pkg) throw new AppError(404, "Không tìm thấy gói", "NOT_FOUND");
    const tr = await prisma.trainer.findUnique({ where: { id: trainerId } });
    if (!tr) throw new AppError(404, "Không tìm thấy HLV", "NOT_FOUND");
    return prisma.packageTrainerAssignment.upsert({
      where: {
        packageId_trainerId: { packageId, trainerId },
      },
      create: { packageId, trainerId },
      update: {},
      include: {
        trainer: { include: { user: { select: { fullName: true, email: true } } } },
      },
    });
  }

  async remove(id: string) {
    await prisma.packageTrainerAssignment.delete({ where: { id } });
    return { id };
  }
}

export const packageTrainerAssignmentService = new PackageTrainerAssignmentService();
