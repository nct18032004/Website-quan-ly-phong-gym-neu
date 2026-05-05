import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { notificationService } from "./notification.service";

function sameLocalDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export class PtCheckInRequestService {
  async requestForBooking(memberUserId: string, bookingId: string) {
    const member = await prisma.member.findUnique({ where: { userId: memberUserId } });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");

    const booking = await prisma.ptBooking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.memberId !== member.id) {
      throw new AppError(404, "Không tìm thấy lịch PT", "NOT_FOUND");
    }
    if (booking.status !== "CONFIRMED") {
      throw new AppError(400, "Chỉ gửi check-in khi lịch đã được xác nhận", "INVALID_STATUS");
    }
    const now = new Date();
    if (!sameLocalDay(now, booking.scheduledStart)) {
      throw new AppError(400, "Chỉ check-in trong ngày tập", "WRONG_DAY");
    }

    const existing = await prisma.ptCheckInRequest.findUnique({ where: { bookingId } });
    if (existing) {
      if (existing.status === "PENDING") {
        throw new AppError(409, "Đã có yêu cầu check-in đang chờ", "DUPLICATE");
      }
      if (existing.status === "APPROVED") {
        throw new AppError(409, "Buổi PT đã được duyệt check-in", "ALREADY_APPROVED");
      }
    }

    const row = await prisma.ptCheckInRequest.upsert({
      where: { bookingId },
      create: {
        bookingId,
        memberId: member.id,
        trainerId: booking.trainerId,
        status: "PENDING",
      },
      update: {
        status: "PENDING",
        note: null,
        reviewedAt: null,
      },
    });

    const [trainerUser, memberRow] = await Promise.all([
      prisma.trainer.findUnique({
        where: { id: booking.trainerId },
        select: { userId: true },
      }),
      prisma.member.findUnique({
        where: { id: member.id },
        include: { user: { select: { fullName: true } } },
      }),
    ]);
    const when = new Date(booking.scheduledStart).toLocaleString("vi-VN");
    if (trainerUser) {
      void notificationService.sendSafe({
        userId: trainerUser.userId,
        title: "Check-in PT cần duyệt",
        body: `${memberRow?.user.fullName ?? "Hội viên"} đã gửi yêu cầu check-in buổi PT ${when}.`,
        type: "PT_REMINDER",
      });
    }

    return row;
  }

  async listPendingForTrainer(trainerUserId: string) {
    const trainer = await prisma.trainer.findUnique({ where: { userId: trainerUserId } });
    if (!trainer) throw new AppError(404, "Không tìm thấy HLV", "NOT_FOUND");

    return prisma.ptCheckInRequest.findMany({
      where: { trainerId: trainer.id, status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: {
        booking: true,
        member: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
      },
    });
  }

  async listMine(memberUserId: string) {
    const member = await prisma.member.findUnique({ where: { userId: memberUserId } });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");
    return prisma.ptCheckInRequest.findMany({
      where: { memberId: member.id },
      orderBy: { createdAt: "desc" },
      include: { booking: true },
    });
  }

  async review(trainerUserId: string, requestId: string, approve: boolean, note?: string) {
    const trainer = await prisma.trainer.findUnique({ where: { userId: trainerUserId } });
    if (!trainer) throw new AppError(404, "Không tìm thấy HLV", "NOT_FOUND");

    const row = await prisma.ptCheckInRequest.findUnique({
      where: { id: requestId },
      include: { booking: true },
    });
    if (!row || row.trainerId !== trainer.id) {
      throw new AppError(404, "Không tìm thấy yêu cầu", "NOT_FOUND");
    }
    if (row.status !== "PENDING") {
      throw new AppError(400, "Yêu cầu đã được xử lý", "INVALID_STATUS");
    }

    if (!approve) {
      const updated = await prisma.ptCheckInRequest.update({
        where: { id: requestId },
        data: { status: "REJECTED", reviewedAt: new Date(), note: note ?? null },
      });
      void this.notifyMemberPtCheckInResult(row.memberId, false, row.booking.scheduledStart, note);
      return updated;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.ptCheckInRequest.update({
        where: { id: requestId },
        data: { status: "APPROVED", reviewedAt: new Date(), note: note ?? null },
      });
      await tx.checkIn.create({
        data: {
          memberId: row.memberId,
          checkedInAt: new Date(),
          source: "PT_TRAINER_APPROVED",
          note: `PT duyệt — booking ${row.bookingId}`,
        },
      });
      return u;
    });
    void this.notifyMemberPtCheckInResult(row.memberId, true, row.booking.scheduledStart, note);
    return updated;
  }

  private notifyMemberPtCheckInResult(
    memberId: string,
    approved: boolean,
    scheduledStart: Date,
    note?: string | null
  ) {
    void prisma.member
      .findUnique({ where: { id: memberId }, select: { userId: true } })
      .then((m) => {
        if (!m) return;
        const when = new Date(scheduledStart).toLocaleString("vi-VN");
        const extra = note?.trim() ? (approved ? ` Ghi chú: ${note.trim()}` : ` Lý do: ${note.trim()}`) : "";
        void notificationService.sendSafe({
          userId: m.userId,
          title: approved ? "Check-in PT được duyệt" : "Check-in PT không được duyệt",
          body: approved
            ? `Buổi PT ${when} đã được HLV duyệt check-in.${extra}`
            : `Yêu cầu check-in buổi PT ${when} đã bị từ chối.${extra}`,
          type: "PT_REMINDER",
        });
      });
  }
}

export const ptCheckInRequestService = new PtCheckInRequestService();
