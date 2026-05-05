import type { Request, Response } from "express";
import { workoutPlanService } from "../services/workout-plan.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const workoutPlanController = {
  listByMember: asyncHandler(async (req: Request, res: Response) => {
    const items = await workoutPlanService.listForMember(req.params.memberId);
    res.json(ApiResponse.success(items));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const p = await workoutPlanService.create(req.body);
    res.status(201).json(ApiResponse.success(p, "Tạo kế hoạch tập"));
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const p = await workoutPlanService.getById(req.params.id);
    res.json(ApiResponse.success(p));
  }),
};
