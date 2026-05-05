import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { ptBookingService } from "../services/pt-booking.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { PtBookingStatus } from "@prisma/client";

export const ptBookingController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole;

    // Restrict member/trainer to their own data.
    let forcedMemberId: string | undefined;
    let forcedTrainerId: string | undefined;
    if (role === "MEMBER") {
      const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");
      forcedMemberId = me.id;
    }
    if (role === "TRAINER") {
      const me = await prisma.trainer.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy HLV của bạn", "FORBIDDEN");
      forcedTrainerId = me.id;
    }

    const fromQ = req.query.from;
    const toQ = req.query.to;
    let scheduledFrom: Date | undefined;
    let scheduledTo: Date | undefined;
    if (typeof fromQ === "string" && typeof toQ === "string") {
      const a = new Date(fromQ);
      const b = new Date(toQ);
      if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime())) {
        scheduledFrom = a;
        scheduledTo = b;
      }
    }

    const result = await ptBookingService.list({
      page: req.query.page,
      limit: req.query.limit,
      memberId: forcedMemberId ?? (req.query.memberId as string | undefined),
      trainerId: forcedTrainerId ?? (req.query.trainerId as string | undefined),
      status: req.query.status as PtBookingStatus | undefined,
      search: req.query.search as string | undefined,
      scheduledFrom,
      scheduledTo,
    });
    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole;
    const b = await ptBookingService.getById(req.params.id);

    if (role === "MEMBER") {
      const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");
      if (b.memberId !== me.id) throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }

    if (role === "TRAINER") {
      const me = await prisma.trainer.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy HLV của bạn", "FORBIDDEN");
      if (b.trainerId !== me.id) throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }

    res.json(ApiResponse.success(b));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole;

    const scheduledStart = new Date(req.body.scheduledStart);
    const scheduledEnd = new Date(req.body.scheduledEnd);
    if (Number.isNaN(scheduledStart.getTime()) || Number.isNaN(scheduledEnd.getTime())) {
      throw new AppError(400, "scheduledStart/scheduledEnd không hợp lệ", "BAD_REQUEST");
    }

    // MEMBER chỉ tạo booking cho chính họ.
    let memberId = req.body.memberId as string | undefined;
    if (role === "MEMBER") {
      const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");
      memberId = me.id;
    }
    if (!memberId) throw new AppError(400, "Thiếu memberId", "BAD_REQUEST");

    const b = await ptBookingService.create({
      ...req.body,
      memberId: memberId!,
      trainerId: req.body.trainerId as string,
      scheduledStart,
      scheduledEnd,
      notes: req.body.notes as string | undefined,
    });
    res.status(201).json(ApiResponse.success(b, "Tạo lịch PT thành công"));
  }),

  setStatus: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole;
    if (role === "TRAINER") {
      const trainer = await prisma.trainer.findUnique({ where: { userId: req.userId! } });
      if (!trainer) throw new AppError(403, "Không tìm thấy HLV của bạn", "FORBIDDEN");

      const booking = await ptBookingService.getById(req.params.id);
      if (booking.trainerId !== trainer.id) throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }

    const b = await ptBookingService.setStatus(req.params.id, req.body.status as PtBookingStatus);
    res.json(ApiResponse.success(b, "Cập nhật trạng thái"));
  }),
};
