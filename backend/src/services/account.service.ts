import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import type { Gender } from "@prisma/client";

export class AccountService {
  async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        avatarUrl: true,
        role: true,
        emailVerified: true,
        member: {
          select: {
            id: true,
            memberCode: true,
            idCard: true,
            dateOfBirth: true,
            gender: true,
            address: true,
            cardPhotoUrl: true,
          },
        },
        trainer: { select: { id: true } },
      },
    });
    if (!user) throw new AppError(404, "Không tìm thấy tài khoản", "NOT_FOUND");
    return user;
  }

  async patchMe(
    userId: string,
    body: {
      fullName?: string;
      phone?: string | null;
      avatarUrl?: string | null;
      dateOfBirth?: string | null;
      gender?: Gender | null;
      address?: string | null;
      idCard?: string | null;
      cardPhotoUrl?: string | null;
    }
  ) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { member: true },
    });
    if (!user) throw new AppError(404, "Không tìm thấy tài khoản", "NOT_FOUND");

    const userData: {
      fullName?: string;
      phone?: string | null;
      avatarUrl?: string | null;
    } = {};
    if (body.fullName !== undefined) userData.fullName = body.fullName;
    if (body.phone !== undefined) userData.phone = body.phone?.trim() || null;
    if (body.avatarUrl !== undefined) {
      userData.avatarUrl = body.avatarUrl && body.avatarUrl.length > 0 ? body.avatarUrl : null;
    }

    if (user.role === "MEMBER" && user.member) {
      const memberData: {
        idCard?: string | null;
        dateOfBirth?: Date | null;
        gender?: Gender | null;
        address?: string | null;
        cardPhotoUrl?: string | null;
      } = {};
      if (body.idCard !== undefined) memberData.idCard = body.idCard?.trim() || null;
      if (body.address !== undefined) memberData.address = body.address?.trim() || null;
      if (body.gender !== undefined) memberData.gender = body.gender;
      if (body.cardPhotoUrl !== undefined) {
        memberData.cardPhotoUrl =
          body.cardPhotoUrl && body.cardPhotoUrl.length > 0 ? body.cardPhotoUrl : null;
      }
      if (body.dateOfBirth !== undefined) {
        memberData.dateOfBirth =
          body.dateOfBirth && body.dateOfBirth.length > 0 ? new Date(body.dateOfBirth) : null;
      }

      return prisma.$transaction(async (tx) => {
        if (Object.keys(userData).length > 0) {
          await tx.user.update({ where: { id: userId }, data: userData });
        }
        if (Object.keys(memberData).length > 0) {
          await tx.member.update({ where: { id: user.member!.id }, data: memberData });
        }
        return this.getMe(userId);
      });
    }

    if (Object.keys(userData).length === 0) {
      return this.getMe(userId);
    }
    await prisma.user.update({ where: { id: userId }, data: userData });
    return this.getMe(userId);
  }
}

export const accountService = new AccountService();
