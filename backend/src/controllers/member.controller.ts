import type { Request, Response } from "express";
import { memberService } from "../services/member.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const memberController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    const m = await memberService.create(req.body);
    res.status(201).json(ApiResponse.success(m, "Tạo hội viên thành công"));
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await memberService.list({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search as string | undefined,
      userIsActive: req.query.userIsActive as string | undefined,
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
    const m = await memberService.getById(req.params.id);
    res.json(ApiResponse.success(m));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const m = await memberService.updateProfile(req.params.id, req.body);
    res.json(ApiResponse.success(m, "Cập nhật hội viên thành công"));
  }),
};
