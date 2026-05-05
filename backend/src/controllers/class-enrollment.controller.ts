import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { classEnrollmentService } from "../services/class-enrollment.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { EnrollmentStatus } from "@prisma/client";

export const classEnrollmentController = {
  listMine: asyncHandler(async (req: Request, res: Response) => {
    const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
    if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;
    const rows = await classEnrollmentService.listMine(me.id, from, to);
    res.json(ApiResponse.success(rows));
  }),

  enroll: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole;
    const { scheduleId, memberId } = req.body as {
      scheduleId: string;
      memberId?: string;
    };
    if (!scheduleId) throw new AppError(400, "Thiếu scheduleId", "BAD_REQUEST");

    // MEMBER tự đăng ký cho chính họ.
    let targetMemberId = memberId;
    if (role === "MEMBER") {
      const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");
      targetMemberId = me.id;
    }

    if (!targetMemberId) {
      throw new AppError(400, "Thiếu memberId", "BAD_REQUEST");
    }

    const e = await classEnrollmentService.enroll(scheduleId, targetMemberId);
    res.status(201).json(ApiResponse.success(e, "Đăng ký lớp thành công"));
  }),

  cancel: asyncHandler(async (req: Request, res: Response) => {
    const enrollmentId = req.params.id;
    const role = req.userRole;

    if (role === "MEMBER") {
      const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");

      const enrollment = await prisma.classEnrollment.findUnique({
        where: { id: enrollmentId },
        select: { memberId: true },
      });
      if (!enrollment) throw new AppError(404, "Không tìm thấy đăng ký", "NOT_FOUND");
      if (enrollment.memberId !== me.id) {
        throw new AppError(403, "Không đủ quyền hủy đăng ký", "FORBIDDEN");
      }
    }

    const e = await classEnrollmentService.cancelEnrollment(enrollmentId);
    res.json(ApiResponse.success(e, "Hủy đăng ký"));
  }),

  /** Điểm danh trực tiếp — chỉ vận hành; HLV dùng luồng duyệt check-in lớp nhóm. */
  attendance: asyncHandler(async (req: Request, res: Response) => {
    const enrollmentId = req.params.id;

    const e = await classEnrollmentService.setAttendance(
      enrollmentId,
      req.body.status as EnrollmentStatus
    );
    res.json(ApiResponse.success(e, "Cập nhật điểm danh"));
  }),
};
