import type { Request, Response } from "express";
import { trainerService } from "../services/trainer.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { z } from "zod";
import { createTrainerSchema, patchTrainerSchema } from "../validators/trainer.validator";

type CreateTrainerBody = z.infer<typeof createTrainerSchema>;
type PatchTrainerBody = z.infer<typeof patchTrainerSchema>;

export const trainerController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    const t = await trainerService.create(req.body as CreateTrainerBody);
    res.status(201).json(ApiResponse.success(t, "Tạo huấn luyện viên thành công"));
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await trainerService.list({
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
    const t = await trainerService.getById(req.params.id);
    res.json(ApiResponse.success(t));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const t = await trainerService.update(req.params.id, req.body as PatchTrainerBody);
    res.json(ApiResponse.success(t, "Cập nhật HLV thành công"));
  }),
};
