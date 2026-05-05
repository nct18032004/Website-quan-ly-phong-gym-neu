import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { trainerPayrollService } from "../services/trainer-payroll.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const trainerPayrollController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    let trainerId: string | undefined;
    if (req.userRole === "TRAINER") {
      const me = await prisma.trainer.findUnique({
        where: { userId: req.userId! },
        select: { id: true },
      });
      if (!me) throw new AppError(404, "Không tìm thấy hồ sơ HLV", "NOT_FOUND");
      trainerId = me.id;
    }

    const result = await trainerPayrollService.list({
      page: req.query.page,
      limit: req.query.limit,
      year: req.query.year ? Number(req.query.year) : undefined,
      month: req.query.month ? Number(req.query.month) : undefined,
      trainerId,
    });
    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),

  upsert: asyncHandler(async (req: Request, res: Response) => {
    const row = await trainerPayrollService.upsertPeriod(req.body);
    res.json(ApiResponse.success(row, "Lưu bảng lương/hoa hồng"));
  }),
};
