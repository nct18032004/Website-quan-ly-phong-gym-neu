import type { Request, Response } from "express";
import { userService } from "../services/user.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { UserRole } from "@prisma/client";

export const userController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await userService.list({
      page: req.query.page,
      limit: req.query.limit,
      role: req.query.role as UserRole | undefined,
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
    const user = await userService.getById(req.params.id);
    res.json(ApiResponse.success(user));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const user = await userService.create(req.body);
    res.status(201).json(ApiResponse.success(user, "Tạo tài khoản thành công"));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const user = await userService.update(req.params.id, req.body, { actorUserId: req.userId });
    res.json(ApiResponse.success(user, "Cập nhật thành công"));
  }),
};
