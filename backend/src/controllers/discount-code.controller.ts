import type { Request, Response } from "express";
import { discountCodeService } from "../services/discount-code.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const discountCodeController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await discountCodeService.list({
      page: req.query.page,
      limit: req.query.limit,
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
    const d = await discountCodeService.getById(req.params.id);
    res.json(ApiResponse.success(d));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const d = await discountCodeService.create(req.body);
    res.status(201).json(ApiResponse.success(d, "Tạo mã giảm giá thành công"));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const d = await discountCodeService.update(req.params.id, req.body);
    res.json(ApiResponse.success(d, "Cập nhật mã giảm giá"));
  }),
};
