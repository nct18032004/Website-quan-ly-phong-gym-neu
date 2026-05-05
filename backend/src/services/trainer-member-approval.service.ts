import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { notificationService } from "./notification.service";

export class TrainerMemberApprovalService {
  async requestFromMember(trainerId: string, memberUserId: string, memberNote?: string) {
    const member = await prisma.member.findUnique({
      where: { userId: memberUserId },
      include: { user: { select: { fullName: true } } },
    });
    if (!member) throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    const trainer = await prisma.trainer.findUnique({
      where: { id: trainerId, isActive: true },
      include: { user: { select: { id: true, fullName: true } } },
    });
    if (!trainer) throw new AppError(404, "Không tìm thấy HLV", "NOT_FOUND");

    const existing = await prisma.trainerMemberApproval.findUnique({
      where: { trainerId_memberId: { trainerId, memberId: member.id } },
    });
    if (existing?.status === "APPROVED") {
      throw new AppError(409, "Bạn đã được HLV này chấp nhận", "ALREADY_APPROVED");
    }
    if (existing?.status === "PENDING") {
      throw new AppError(409, "Đã có yêu cầu đang chờ duyệt", "PENDING_EXISTS");
    }
    if (existing) {
      const row = await prisma.trainerMemberApproval.update({
        where: { id: existing.id },
        data: {
          status: "PENDING",
          memberNote: memberNote?.slice(0, 500) ?? null,
          reviewedAt: null,
        },
        include: {
          trainer: { include: { user: { select: { fullName: true } } } },
        },
      });
      void notificationService.sendSafe({
        userId: trainer.user.id,
        title: "Yêu cầu ghép HLV",
        body: `${member.user.fullName} gửi lại yêu cầu được bạn huấn luyện.${memberNote?.trim() ? ` Ghi chú: ${memberNote.trim().slice(0, 300)}` : ""}`,
        type: "SYSTEM",
      });
      return row;
    }
    const row = await prisma.trainerMemberApproval.create({
      data: {
        trainerId,
        memberId: member.id,
        memberNote: memberNote?.slice(0, 500),
      },
      include: {
        trainer: { include: { user: { select: { fullName: true } } } },
      },
    });
    void notificationService.sendSafe({
      userId: trainer.user.id,
      title: "Yêu cầu ghép HLV mới",
      body: `${member.user.fullName} muốn được bạn huấn luyện.${memberNote?.trim() ? ` Ghi chú: ${memberNote.trim().slice(0, 300)}` : ""}`,
      type: "SYSTEM",
    });
    return row;
  }

  /** Admin/Staff tạo yêu cầu chờ HLV duyệt */
  async createByStaff(trainerId: string, memberId: string) {
    const trainer = await prisma.trainer.findUnique({
      where: { id: trainerId },
      include: { user: { select: { id: true, fullName: true } } },
    });
    if (!trainer) throw new AppError(404, "Không tìm thấy HLV", "NOT_FOUND");
    const member = await prisma.member.findUnique({
      where: { id: memberId },
      include: { user: { select: { fullName: true } } },
    });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");

    const existing = await prisma.trainerMemberApproval.findUnique({
      where: { trainerId_memberId: { trainerId, memberId } },
    });
    if (existing?.status === "APPROVED") {
      throw new AppError(409, "Hội viên đã được chấp nhận", "ALREADY_APPROVED");
    }
    if (existing?.status === "PENDING") {
      return existing;
    }
    if (existing) {
      const row = await prisma.trainerMemberApproval.update({
        where: { id: existing.id },
        data: { status: "PENDING", reviewedAt: null },
        include: {
          member: { include: { user: { select: { fullName: true, email: true } } } },
        },
      });
      void notificationService.sendSafe({
        userId: trainer.user.id,
        title: "Yêu cầu ghép HLV",
        body: `Lễ tân đã gửi yêu cầu: ${member.user.fullName} cần bạn duyệt ghép lớp/PT.`,
        type: "SYSTEM",
      });
      return row;
    }
    const row = await prisma.trainerMemberApproval.create({
      data: { trainerId, memberId },
      include: {
        member: { include: { user: { select: { fullName: true, email: true } } } },
      },
    });
    void notificationService.sendSafe({
      userId: trainer.user.id,
      title: "Yêu cầu ghép HLV",
      body: `Lễ tân đã gửi yêu cầu: ${member.user.fullName} cần bạn duyệt ghép lớp/PT.`,
      type: "SYSTEM",
    });
    return row;
  }

  async listForTrainer(trainerUserId: string, status?: "PENDING" | "APPROVED" | "REJECTED") {
    const trainer = await prisma.trainer.findUnique({ where: { userId: trainerUserId } });
    if (!trainer) throw new AppError(404, "Không tìm thấy hồ sơ HLV", "NOT_FOUND");
    return prisma.trainerMemberApproval.findMany({
      where: {
        trainerId: trainer.id,
        ...(status ? { status } : {}),
      },
      include: {
        member: {
          include: { user: { select: { fullName: true, email: true, phone: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async listMineAsMember(memberUserId: string) {
    const member = await prisma.member.findUnique({ where: { userId: memberUserId } });
    if (!member) throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    return prisma.trainerMemberApproval.findMany({
      where: { memberId: member.id },
      include: {
        trainer: { include: { user: { select: { fullName: true, email: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async review(trainerUserId: string, approvalId: string, approve: boolean) {
    const trainer = await prisma.trainer.findUnique({ where: { userId: trainerUserId } });
    if (!trainer) throw new AppError(404, "Không tìm thấy hồ sơ HLV", "NOT_FOUND");
    const existing = await prisma.trainerMemberApproval.findUnique({
      where: { id: approvalId },
    });
    if (!existing || existing.trainerId !== trainer.id) {
      throw new AppError(404, "Không tìm thấy yêu cầu", "NOT_FOUND");
    }
    if (existing.status !== "PENDING") {
      throw new AppError(400, "Yêu cầu đã được xử lý", "INVALID_STATE");
    }
    const row = await prisma.trainerMemberApproval.update({
      where: { id: approvalId },
      data: {
        status: approve ? "APPROVED" : "REJECTED",
        reviewedAt: new Date(),
      },
      include: {
        member: { include: { user: { select: { fullName: true } } } },
        trainer: { include: { user: { select: { fullName: true } } } },
      },
    });
    void notificationService.sendSafe({
      userId: row.member.userId,
      title: approve ? "HLV đã chấp nhận" : "HLV đã từ chối",
      body: approve
        ? `HLV ${row.trainer.user.fullName} đã chấp nhận bạn vào danh sách học viên được huấn luyện.`
        : `HLV ${row.trainer.user.fullName} đã từ chối yêu cầu ghép huấn luyện.`,
      type: "SYSTEM",
    });
    return row;
  }
}

export const trainerMemberApprovalService = new TrainerMemberApprovalService();
