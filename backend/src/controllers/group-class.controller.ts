import type { Request, Response } from "express";
import { groupClassService } from "../services/group-class.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const groupClassController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await groupClassService.list({
      page: req.query.page,
      limit: req.query.limit,
      activeOnly: req.query.activeOnly === "true",
      search: req.query.search as string | undefined,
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
    const g = await groupClassService.getById(req.params.id);
    res.json(ApiResponse.success(g));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const g = await groupClassService.create(req.body);
    res.status(201).json(ApiResponse.success(g, "Tạo môn lớp"));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const g = await groupClassService.update(req.params.id, req.body);
    res.json(ApiResponse.success(g, "Cập nhật môn lớp"));
  }),
};
