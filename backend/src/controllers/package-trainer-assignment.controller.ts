import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { packageTrainerAssignmentService } from "../services/package-trainer-assignment.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const packageTrainerAssignmentController = {
  listMine: asyncHandler(async (req: Request, res: Response) => {
    const trainer = await prisma.trainer.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!trainer) throw new AppError(404, "Không tìm thấy hồ sơ HLV", "NOT_FOUND");
    const rows = await packageTrainerAssignmentService.listForTrainer(trainer.id);
    res.json(ApiResponse.success(rows));
  }),

  listByPackage: asyncHandler(async (req: Request, res: Response) => {
    const rows = await packageTrainerAssignmentService.listByPackage(req.params.packageId);
    res.json(ApiResponse.success(rows));
  }),

  assign: asyncHandler(async (req: Request, res: Response) => {
    const { packageId, trainerId } = req.body as { packageId: string; trainerId: string };
    const row = await packageTrainerAssignmentService.assign(packageId, trainerId);
    res.status(201).json(ApiResponse.success(row, "Đã gán HLV cho gói"));
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await packageTrainerAssignmentService.remove(req.params.id);
    res.json(ApiResponse.success(null, "Đã gỡ gán"));
  }),
};
