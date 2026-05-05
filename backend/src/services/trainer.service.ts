import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { hashPassword } from "../utils/password.util";
import { parsePagination } from "../utils/pagination";

export class TrainerService {
  async create(data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string | null;
    bio?: string | null;
    specialties?: string | null;
    certificateSummary?: string | null;
    pricePerSession: number;
    commissionPercent?: number | null;
    avatarUrl?: string | null;
  }) {
    const email = data.email.toLowerCase().trim();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      throw new AppError(409, "Email đã được sử dụng", "DUPLICATE_EMAIL");
    }
    const passwordHash = await hashPassword(data.password);
    const avatar =
      data.avatarUrl && String(data.avatarUrl).length > 0 ? data.avatarUrl : null;
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: data.fullName,
          phone: data.phone ?? undefined,
          role: "TRAINER",
          ...(avatar !== null ? { avatarUrl: avatar } : {}),
        },
      });
      return tx.trainer.create({
        data: {
          userId: user.id,
          bio: data.bio ?? undefined,
          specialties: data.specialties ?? undefined,
          certificateSummary: data.certificateSummary ?? undefined,
          pricePerSession: data.pricePerSession,
          commissionPercent: data.commissionPercent ?? null,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phone: true,
              avatarUrl: true,
            },
          },
        },
      });
    });
  }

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
              { user: { fullName: { contains: query.search.trim() } } },
              { user: { email: { contains: query.search.trim() } } },
              { user: { phone: { contains: query.search.trim() } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.trainer.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phone: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.trainer.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const t = await prisma.trainer.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!t) throw new AppError(404, "Không tìm thấy huấn luyện viên", "NOT_FOUND");
    return t;
  }

  async update(
    id: string,
    data: Partial<{
      bio: string | null;
      specialties: string | null;
      certificateSummary: string | null;
      pricePerSession: number;
      commissionPercent: number | null;
      isActive: boolean;
      avatarUrl: string | null;
    }>
  ) {
    const t = await this.getById(id);
    const { avatarUrl, ...rest } = data;
    const trainerFields = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v !== undefined)
    ) as Partial<typeof rest>;

    return prisma.$transaction(async (tx) => {
      if (avatarUrl !== undefined) {
        await tx.user.update({
          where: { id: t.userId },
          data: {
            avatarUrl:
              avatarUrl && String(avatarUrl).length > 0 ? String(avatarUrl) : null,
          },
        });
      }
      if (Object.keys(trainerFields).length > 0) {
        return tx.trainer.update({
          where: { id },
          data: trainerFields,
          include: {
            user: {
              select: {
                id: true,
                email: true,
                fullName: true,
                phone: true,
                avatarUrl: true,
              },
            },
          },
        });
      }
      return tx.trainer.findUniqueOrThrow({
        where: { id },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phone: true,
              avatarUrl: true,
            },
          },
        },
      });
    });
  }
}

export const trainerService = new TrainerService();
