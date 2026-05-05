import type { Request, Response } from "express";
import { bodyMetricService } from "../services/body-metric.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const bodyMetricController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await bodyMetricService.list(req.params.memberId, {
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

  create: asyncHandler(async (req: Request, res: Response) => {
    const m = await bodyMetricService.create({
      ...req.body,
      memberId: req.params.memberId,
      recordedAt: new Date(req.body.recordedAt),
    });
    res.status(201).json(ApiResponse.success(m, "Lưu chỉ số"));
  }),
};
