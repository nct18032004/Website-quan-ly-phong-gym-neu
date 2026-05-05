import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { getMemberAllowedGroupClassIds } from "./member-package-group-access.service";
import { notificationService } from "./notification.service";
import type { EnrollmentStatus } from "@prisma/client";

export class ClassEnrollmentService {
  async listMine(memberId: string, from?: Date, to?: Date) {
    const rows = await prisma.classEnrollment.findMany({
      where: {
        memberId,
        status: { in: ["ENROLLED", "ATTENDED"] },
        ...(from && to
          ? {
              schedule: {
                startTime: { gte: from, lte: to },
              },
            }
          : {}),
      },
      include: {
        schedule: {
          include: {
            groupClass: true,
            trainer: { include: { user: { select: { fullName: true } } } },
          },
        },
        checkInRequest: true,
      },
      orderBy: { schedule: { startTime: "asc" } },
    });
    const allowed = await getMemberAllowedGroupClassIds(memberId);
    return rows.filter((r) => allowed.includes(r.schedule.groupClassId));
  }

  async enroll(scheduleId: string, memberId: string) {
    const schedule = await prisma.classSchedule.findUnique({
      where: { id: scheduleId },
    });
    if (!schedule || schedule.status !== "SCHEDULED") {
      throw new AppError(400, "Lớp không khả dụng để đăng ký", "INVALID_CLASS");
    }
    const allowedGroupIds = await getMemberAllowedGroupClassIds(memberId);
    if (!allowedGroupIds.includes(schedule.groupClassId)) {
      throw new AppError(
        403,
        "Gói tập hiện tại không bao gồm môn này hoặc bạn chưa có gói lớp nhóm còn hiệu lực.",
        "PACKAGE_CLASS_DENIED"
      );
    }
    const enrolledCount = await prisma.classEnrollment.count({
      where: { scheduleId, status: "ENROLLED" },
    });
    if (enrolledCount >= schedule.maxCapacity) {
      throw new AppError(400, "Lớp đã đủ chỗ", "CLASS_FULL");
    }
    const dup = await prisma.classEnrollment.findFirst({
      where: { scheduleId, memberId, status: "ENROLLED" },
    });
    if (dup) {
      throw new AppError(409, "Bạn đã đăng ký buổi lớp này rồi.", "ALREADY_ENROLLED");
    }

    const row = await prisma.classEnrollment.create({
      data: {
        scheduleId,
        memberId,
        status: "ENROLLED",
      },
      include: {
        member: { include: { user: { select: { fullName: true } } } },
        schedule: {
          include: {
            groupClass: { select: { name: true } },
            trainer: { include: { user: { select: { fullName: true, id: true } } } },
          },
        },
      },
    });

    const when = new Date(row.schedule.startTime).toLocaleString("vi-VN");
    void notificationService.sendSafe({
      userId: row.member.userId,
      title: "Đăng ký lớp thành công",
      body: `Bạn đã đăng ký buổi "${row.schedule.groupClass.name}" — ${when}, phòng ${row.schedule.roomName}${
        row.schedule.trainer?.user.fullName ? `, HLV ${row.schedule.trainer.user.fullName}` : ""
      }.`,
      type: "CLASS_REMINDER",
    });
    if (row.schedule.trainer?.user.id) {
      void notificationService.sendSafe({
        userId: row.schedule.trainer.user.id,
        title: "Học viên mới đăng ký lớp",
        body: `${row.member.user.fullName} vừa đăng ký buổi "${row.schedule.groupClass.name}" (${when}, ${row.schedule.roomName}).`,
        type: "CLASS_REMINDER",
      });
    }

    return row;
  }

  async cancelEnrollment(enrollmentId: string) {
    const before = await prisma.classEnrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        member: { select: { userId: true } },
        schedule: { include: { groupClass: { select: { name: true } } } },
      },
    });
    if (!before) {
      throw new AppError(404, "Không tìm thấy đăng ký", "NOT_FOUND");
    }
    const row = await prisma.classEnrollment.update({
      where: { id: enrollmentId },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    const when = new Date(before.schedule.startTime).toLocaleString("vi-VN");
    void notificationService.sendSafe({
      userId: before.member.userId,
      title: "Đã hủy đăng ký lớp",
      body: `Bạn đã hủy đăng ký buổi "${before.schedule.groupClass.name}" (${when}).`,
      type: "CLASS_REMINDER",
    });
    return row;
  }

  async setAttendance(enrollmentId: string, status: EnrollmentStatus) {
    return prisma.classEnrollment.update({
      where: { id: enrollmentId },
      data: { status },
    });
  }
}

export const classEnrollmentService = new ClassEnrollmentService();
