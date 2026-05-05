import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { reportService } from "../services/report.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const reportController = {
  dashboard: asyncHandler(async (_req: Request, res: Response) => {
    const data = await reportService.dashboardSummary();
    res.json(ApiResponse.success(data));
  }),

  dashboardAnalytics: asyncHandler(async (req: Request, res: Response) => {
    const from = typeof req.query.from === "string" ? req.query.from : undefined;
    const to = typeof req.query.to === "string" ? req.query.to : undefined;
    const data = await reportService.dashboardAnalytics(from, to);
    res.json(ApiResponse.success(data));
  }),

  memberOverview: asyncHandler(async (req: Request, res: Response) => {
    if (req.userRole !== "MEMBER") {
      throw new AppError(403, "Chỉ dành cho hội viên", "FORBIDDEN");
    }
    const member = await prisma.member.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    }
    const data = await reportService.memberOverview(member.id);
    res.json(ApiResponse.success(data));
  }),

  trainerOverview: asyncHandler(async (req: Request, res: Response) => {
    if (req.userRole !== "TRAINER") {
      throw new AppError(403, "Chỉ dành cho huấn luyện viên", "FORBIDDEN");
    }
    const trainer = await prisma.trainer.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!trainer) {
      throw new AppError(404, "Không tìm thấy hồ sơ HLV", "NOT_FOUND");
    }
    const data = await reportService.trainerOverview(trainer.id);
    res.json(ApiResponse.success(data));
  }),
};
