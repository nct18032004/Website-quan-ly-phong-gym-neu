import type { Request, Response } from "express";
import { accountService } from "../services/account.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const accountController = {
  getMe: asyncHandler(async (req: Request, res: Response) => {
    const row = await accountService.getMe(req.userId!);
    res.json(ApiResponse.success(row));
  }),

  patchMe: asyncHandler(async (req: Request, res: Response) => {
    const row = await accountService.patchMe(req.userId!, req.body);
    res.json(ApiResponse.success(row, "Đã cập nhật hồ sơ"));
  }),
};
