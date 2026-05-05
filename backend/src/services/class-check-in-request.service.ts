import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { getMemberAllowedGroupClassIds } from "./member-package-group-access.service";
import { notificationService } from "./notification.service";

function sameLocalDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export class ClassCheckInRequestService {
  async requestForEnrollment(memberUserId: string, enrollmentId: string, memberNote?: string) {
    const member = await prisma.member.findUnique({ where: { userId: memberUserId } });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");

    const enrollment = await prisma.classEnrollment.findUnique({
      where: { id: enrollmentId },
      include: { schedule: true },
    });
    if (!enrollment || enrollment.memberId !== member.id) {
      throw new AppError(404, "Không tìm thấy đăng ký lớp", "NOT_FOUND");
    }
    const allowed = await getMemberAllowedGroupClassIds(member.id);
    if (!allowed.includes(enrollment.schedule.groupClassId)) {
      throw new AppError(
        403,
        "Gói tập hiện tại không cho phép check-in buổi lớp này hoặc gói đã hết hạn.",
        "PACKAGE_CLASS_DENIED"
      );
    }
    if (enrollment.status !== "ENROLLED") {
      throw new AppError(400, "Chỉ gửi check-in khi đang ở trạng thái đã đăng ký", "INVALID_STATUS");
    }
    const schedule = enrollment.schedule;
    if (!schedule || schedule.status !== "SCHEDULED") {
      throw new AppError(400, "Buổi lớp không khả dụng", "INVALID_CLASS");
    }
    if (!schedule.trainerId) {
      throw new AppError(400, "Lớp chưa có HLV phụ trách — vui lòng liên hệ quầy lễ tân", "NO_TRAINER");
    }

    const now = new Date();
    if (!sameLocalDay(now, schedule.startTime)) {
      throw new AppError(400, "Chỉ gửi yêu cầu check-in trong ngày diễn ra buổi lớp", "WRONG_DAY");
    }

    const existing = await prisma.classCheckInRequest.findUnique({ where: { enrollmentId } });
    if (existing) {
      if (existing.status === "PENDING") {
        throw new AppError(409, "Đã có yêu cầu check-in đang chờ HLV duyệt", "DUPLICATE");
      }
      if (existing.status === "APPROVED") {
        throw new AppError(409, "Buổi lớp đã được duyệt check-in", "ALREADY_APPROVED");
      }
    }

    const row = await prisma.classCheckInRequest.upsert({
      where: { enrollmentId },
      create: {
        enrollmentId,
        memberId: member.id,
        scheduleId: schedule.id,
        trainerId: schedule.trainerId,
        status: "PENDING",
        memberNote: memberNote?.trim() || null,
      },
      update: {
        status: "PENDING",
        memberNote: memberNote?.trim() || null,
        trainerNote: null,
        reviewedAt: null,
        reviewedByTrainerId: null,
      },
    });

    const [trainerUser, gc, memberRow] = await Promise.all([
      prisma.trainer.findUnique({
        where: { id: schedule.trainerId! },
        select: { userId: true },
      }),
      prisma.groupClass.findUnique({
        where: { id: schedule.groupClassId },
        select: { name: true },
      }),
      prisma.member.findUnique({
        where: { id: member.id },
        include: { user: { select: { fullName: true } } },
      }),
    ]);
    const when = new Date(schedule.startTime).toLocaleString("vi-VN");
    if (trainerUser) {
      void notificationService.sendSafe({
        userId: trainerUser.userId,
        title: "Check-in lớp nhóm cần duyệt",
        body: `${memberRow?.user.fullName ?? "Hội viên"} đã gửi yêu cầu check-in buổi "${gc?.name ?? "lớp"}" — ${when}, ${schedule.roomName}.`,
        type: "CLASS_REMINDER",
      });
    }

    return row;
  }

  async listMine(memberUserId: string) {
    const member = await prisma.member.findUnique({ where: { userId: memberUserId } });
    if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");
    return prisma.classCheckInRequest.findMany({
      where: { memberId: member.id },
      orderBy: { createdAt: "desc" },
      include: {
        schedule: {
          include: {
            groupClass: { select: { name: true } },
            trainer: { include: { user: { select: { fullName: true } } } },
          },
        },
      },
    });
  }

  async listPendingForStaff() {
    return prisma.classCheckInRequest.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: {
        enrollment: true,
        schedule: {
          include: {
            groupClass: { select: { name: true } },
            trainer: { include: { user: { select: { fullName: true } } } },
          },
        },
        member: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
      },
    });
  }

  async listPendingForTrainer(trainerUserId: string) {
    const trainer = await prisma.trainer.findUnique({ where: { userId: trainerUserId } });
    if (!trainer) throw new AppError(404, "Không tìm thấy HLV", "NOT_FOUND");
    return prisma.classCheckInRequest.findMany({
      where: { status: "PENDING", trainerId: trainer.id },
      orderBy: { createdAt: "asc" },
      include: {
        enrollment: true,
        schedule: {
          include: {
            groupClass: { select: { name: true } },
            trainer: { include: { user: { select: { fullName: true } } } },
          },
        },
        member: { include: { user: { select: { fullName: true, email: true, phone: true } } } },
      },
    });
  }

  async review(
    reviewerUserId: string,
    reviewerRole: string,
    requestId: string,
    approve: boolean,
    note?: string
  ) {
    const row = await prisma.classCheckInRequest.findUnique({
      where: { id: requestId },
      include: { schedule: { include: { groupClass: { select: { name: true } } } } },
    });
    if (!row) throw new AppError(404, "Không tìm thấy yêu cầu", "NOT_FOUND");
    if (row.status !== "PENDING") {
      throw new AppError(400, "Yêu cầu đã được xử lý", "INVALID_STATUS");
    }

    if (reviewerRole === "TRAINER") {
      const trainer = await prisma.trainer.findUnique({ where: { userId: reviewerUserId } });
      if (!trainer) throw new AppError(403, "Không tìm thấy HLV", "FORBIDDEN");
      if (row.trainerId !== trainer.id && row.schedule?.trainerId !== trainer.id) {
        throw new AppError(403, "Bạn không phải HLV phụ trách buổi lớp này", "FORBIDDEN");
      }
      const reviewedByTrainerId = trainer.id;

      if (!approve) {
        const updated = await prisma.classCheckInRequest.update({
          where: { id: requestId },
          data: {
            status: "REJECTED",
            reviewedAt: new Date(),
            trainerNote: note?.trim() || null,
            reviewedByTrainerId,
          },
        });
        void this.notifyMemberClassCheckInReviewed(row.memberId, false, row.schedule, note);
        return updated;
      }

      const [updated] = await prisma.$transaction([
        prisma.classCheckInRequest.update({
          where: { id: requestId },
          data: {
            status: "APPROVED",
            reviewedAt: new Date(),
            trainerNote: note?.trim() || null,
            reviewedByTrainerId,
          },
        }),
        prisma.classEnrollment.update({
          where: { id: row.enrollmentId },
          data: { status: "ATTENDED" },
        }),
      ]);
      void this.notifyMemberClassCheckInReviewed(row.memberId, true, row.schedule, note);
      return updated;
    }

    if (reviewerRole === "ADMIN" || reviewerRole === "STAFF") {
      if (!approve) {
        const updated = await prisma.classCheckInRequest.update({
          where: { id: requestId },
          data: {
            status: "REJECTED",
            reviewedAt: new Date(),
            trainerNote: note?.trim() || null,
          },
        });
        void this.notifyMemberClassCheckInReviewed(row.memberId, false, row.schedule, note);
        return updated;
      }
      const [updated] = await prisma.$transaction([
        prisma.classCheckInRequest.update({
          where: { id: requestId },
          data: {
            status: "APPROVED",
            reviewedAt: new Date(),
            trainerNote: note?.trim() || null,
          },
        }),
        prisma.classEnrollment.update({
          where: { id: row.enrollmentId },
          data: { status: "ATTENDED" },
        }),
      ]);
      void this.notifyMemberClassCheckInReviewed(row.memberId, true, row.schedule, note);
      return updated;
    }

    throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
  }

  private notifyMemberClassCheckInReviewed(
    memberId: string,
    approved: boolean,
    schedule: {
      roomName: string;
      startTime: Date;
      groupClass: { name: string } | null;
    } | null,
    note?: string
  ) {
    void prisma.member
      .findUnique({ where: { id: memberId }, select: { userId: true } })
      .then((m) => {
        if (!m) return;
        const className = schedule?.groupClass?.name ?? "lớp nhóm";
        const when = schedule ? new Date(schedule.startTime).toLocaleString("vi-VN") : "";
        const extra = note?.trim() ? (approved ? ` Ghi chú: ${note.trim()}` : ` Lý do: ${note.trim()}`) : "";
        void notificationService.sendSafe({
          userId: m.userId,
          title: approved ? "Check-in lớp được duyệt" : "Check-in lớp không được duyệt",
          body: approved
            ? `Buổi "${className}" (${when}, ${schedule?.roomName ?? ""}) đã được duyệt check-in.${extra}`
            : `Yêu cầu check-in buổi "${className}" (${when}) đã bị từ chối.${extra}`,
          type: "CLASS_REMINDER",
        });
      });
  }
}

export const classCheckInRequestService = new ClassCheckInRequestService();
