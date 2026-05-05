import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { hashPassword } from "../utils/password.util";
import { parsePagination } from "../utils/pagination";
import type { Gender } from "@prisma/client";
import type { Prisma } from "@prisma/client";

export class MemberService {
  async create(data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    idCard?: string;
    gender?: Gender;
    address?: string;
    dateOfBirth?: Date | string;
  }) {
    const email = data.email.toLowerCase().trim();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      throw new AppError(409, "Email đã được sử dụng", "DUPLICATE_EMAIL");
    }
    const memberCode = `HV${Date.now().toString(36).toUpperCase()}`;
    const passwordHash = await hashPassword(data.password);
    const dob =
      data.dateOfBirth != null && data.dateOfBirth !== ""
        ? new Date(data.dateOfBirth)
        : undefined;
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: data.fullName,
          phone: data.phone,
          role: "MEMBER",
          emailVerified: true,
        },
      });
      return tx.member.create({
        data: {
          userId: user.id,
          memberCode,
          idCard: data.idCard,
          gender: data.gender,
          address: data.address,
          dateOfBirth: dob,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phone: true,
              avatarUrl: true,
              isActive: true,
            },
          },
        },
      });
    });
  }

  async list(query: { page?: unknown; limit?: unknown; search?: string; userIsActive?: string }) {
    const { page, limit, skip } = parsePagination(query);
    const userIsActive =
      query.userIsActive === "true" ? true : query.userIsActive === "false" ? false : undefined;
    const where: Prisma.MemberWhereInput = {
      ...(userIsActive !== undefined ? { user: { isActive: userIsActive } } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { memberCode: { contains: query.search.trim() } },
              { idCard: { contains: query.search.trim() } },
              { user: { fullName: { contains: query.search.trim() } } },
              { user: { phone: { contains: query.search.trim() } } },
              { user: { email: { contains: query.search.trim() } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.member.findMany({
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
              isActive: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.member.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async getById(id: string) {
    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            avatarUrl: true,
            isActive: true,
          },
        },
      },
    });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");
    return member;
  }

  async updateProfile(
    memberId: string,
    data: Partial<{
      idCard: string | null;
      dateOfBirth: string | Date | null;
      gender: Gender | null;
      address: string | null;
      cardPhotoUrl: string | null;
      notes: string | null;
      fullName: string;
      phone: string | null;
      isActive: boolean;
      newPassword: string;
    }>
  ) {
    const member = await prisma.member.findUnique({
      where: { id: memberId },
      select: { userId: true },
    });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");

    let passwordHash: string | undefined;
    if (data.newPassword !== undefined && String(data.newPassword).trim() !== "") {
      const pw = String(data.newPassword).trim();
      if (pw.length < 6) {
        throw new AppError(400, "Mật khẩu mới tối thiểu 6 ký tự", "WEAK_PASSWORD");
      }
      passwordHash = await hashPassword(pw);
    }

    const memberData: Prisma.MemberUpdateInput = {};
    if (data.idCard !== undefined) {
      memberData.idCard = data.idCard === "" || data.idCard == null ? null : data.idCard.trim();
    }
    if (data.gender !== undefined) memberData.gender = data.gender;
    if (data.address !== undefined) {
      memberData.address = data.address === "" || data.address == null ? null : data.address.trim();
    }
    if (data.cardPhotoUrl !== undefined) {
      memberData.cardPhotoUrl =
        data.cardPhotoUrl && data.cardPhotoUrl.length > 0 ? data.cardPhotoUrl : null;
    }
    if (data.notes !== undefined) {
      memberData.notes = data.notes === "" || data.notes == null ? null : data.notes.trim();
    }
    if (data.dateOfBirth !== undefined) {
      memberData.dateOfBirth =
        data.dateOfBirth === null || data.dateOfBirth === ""
          ? null
          : new Date(data.dateOfBirth as string | Date);
    }

    const userData: Prisma.UserUpdateInput = {};
    if (data.fullName !== undefined) userData.fullName = data.fullName.trim();
    if (data.phone !== undefined) {
      userData.phone = data.phone === "" || data.phone == null ? null : String(data.phone).trim();
    }
    if (data.isActive !== undefined) userData.isActive = data.isActive;
    if (passwordHash !== undefined) userData.passwordHash = passwordHash;

    const hasMember = Object.keys(memberData).length > 0;
    const hasUser = Object.keys(userData).length > 0;
    if (!hasMember && !hasUser) {
      return this.getById(memberId);
    }

    await prisma.$transaction(async (tx) => {
      if (hasUser) {
        await tx.user.update({ where: { id: member.userId }, data: userData });
      }
      if (hasMember) {
        await tx.member.update({ where: { id: memberId }, data: memberData });
      }
    });

    return this.getById(memberId);
  }
}

export const memberService = new MemberService();
