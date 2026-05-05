import type { Request, Response } from "express";
import { equipmentService } from "../services/equipment.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const equipmentController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await equipmentService.list({
      page: req.query.page,
      limit: req.query.limit,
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
    const e = await equipmentService.getById(req.params.id);
    res.json(ApiResponse.success(e));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const e = await equipmentService.create(req.body);
    res.status(201).json(ApiResponse.success(e, "Thêm thiết bị"));
  }),
};
