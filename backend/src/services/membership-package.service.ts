import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";
import type { PackageType } from "@prisma/client";

export class MembershipPackageService {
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
        ? {
            OR: [
              { name: { contains: query.search.trim() } },
              { slug: { contains: query.search.trim() } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.membershipPackage.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.membershipPackage.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const pkg = await prisma.membershipPackage.findUnique({
      where: { id },
      include: {
        trainerAssignments: {
          include: {
            trainer: {
              include: {
                user: { select: { fullName: true, email: true, phone: true, avatarUrl: true } },
              },
            },
          },
        },
      },
    });
    if (!pkg) throw new AppError(404, "Không tìm thấy gói tập", "NOT_FOUND");
    const { trainerAssignments, ...rest } = pkg;
    return {
      ...rest,
      assignedTrainers: trainerAssignments.map((a) => ({
        trainerId: a.trainer.id,
        fullName: a.trainer.user.fullName,
        email: a.trainer.user.email,
        phone: a.trainer.user.phone,
        avatarUrl: a.trainer.user.avatarUrl,
        bio: a.trainer.bio,
        specialties: a.trainer.specialties,
        isActive: a.trainer.isActive,
        pricePerSession: a.trainer.pricePerSession,
      })),
    };
  }

  async create(data: {
    name: string;
    slug: string;
    description?: string;
    ptProgramDescription?: string | null;
    packageType: PackageType;
    durationDays: number;
    price: number;
    ptSessionsIncluded?: number;
    includesGroupClasses?: boolean;
    maxGroupClassesPerMonth?: number | null;
  }) {
    return prisma.membershipPackage.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        ptProgramDescription: data.ptProgramDescription ?? null,
        packageType: data.packageType,
        durationDays: data.durationDays,
        price: data.price,
        ptSessionsIncluded: data.ptSessionsIncluded ?? 0,
        includesGroupClasses: data.includesGroupClasses ?? false,
        maxGroupClassesPerMonth: data.maxGroupClassesPerMonth ?? null,
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string | null;
      ptProgramDescription: string | null;
      price: number;
      durationDays: number;
      isActive: boolean;
      ptSessionsIncluded: number;
      includesGroupClasses: boolean;
    }>
  ) {
    await this.getById(id);
    return prisma.membershipPackage.update({ where: { id }, data });
  }
}

export const membershipPackageService = new MembershipPackageService();
