import type { UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { hashPassword } from "../utils/password.util";
import { parsePagination } from "../utils/pagination";

export class UserService {
  async list(query: { page?: unknown; limit?: unknown; role?: UserRole; search?: string }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.search
        ? {
            OR: [
              { email: { contains: query.search } },
              { fullName: { contains: query.search } },
              { phone: { contains: query.search } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          isActive: true,
          avatarUrl: true,
          createdAt: true,
        },
      }),
      prisma.user.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) throw new AppError(404, "Không tìm thấy người dùng", "NOT_FOUND");
    return user;
  }

  async create(data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role: UserRole;
  }) {
    const exists = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase().trim() },
    });
    if (exists) {
      throw new AppError(409, "Email đã được sử dụng", "DUPLICATE_EMAIL");
    }
    const passwordHash = await hashPassword(data.password);
    return prisma.user.create({
      data: {
        email: data.email.toLowerCase().trim(),
        passwordHash,
        fullName: data.fullName,
        phone: data.phone,
        role: data.role,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  async update(
    id: string,
    data: Partial<{ fullName: string; phone: string; isActive: boolean; avatarUrl: string }>,
    opts?: { actorUserId?: string }
  ) {
    await this.getById(id);
    if (data.isActive === false && opts?.actorUserId != null && opts.actorUserId === id) {
      throw new AppError(
        400,
        "Không thể khóa tài khoản của chính bạn. Hãy nhờ quản trị viên khác nếu cần.",
        "SELF_DEACTIVATION"
      );
    }
    return prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
        avatarUrl: true,
        updatedAt: true,
      },
    });
  }
}

export const userService = new UserService();
