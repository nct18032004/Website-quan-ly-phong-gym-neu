import type { Request, Response } from "express";
import { membershipPackageService } from "../services/membership-package.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const membershipPackageController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await membershipPackageService.list({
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
    const p = await membershipPackageService.getById(req.params.id);
    res.json(ApiResponse.success(p));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const p = await membershipPackageService.create(req.body);
    res.status(201).json(ApiResponse.success(p, "Tạo gói tập thành công"));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const p = await membershipPackageService.update(req.params.id, req.body);
    res.json(ApiResponse.success(p, "Cập nhật gói tập thành công"));
  }),
};
