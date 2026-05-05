import type { Request, Response } from "express";
import type { NotificationType } from "@prisma/client";
import { notificationService } from "../services/notification.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { AdminBroadcastInput } from "../validators/notification.validator";

export const notificationController = {
  listMine: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    const result = await notificationService.listForUser(userId, {
      page: req.query.page,
      limit: req.query.limit,
      unreadOnly: req.query.unreadOnly === "true",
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
    const n = await notificationService.create(req.body as {
      userId: string;
      title: string;
      body: string;
      type: NotificationType;
    });
    res.status(201).json(ApiResponse.success(n, "Đã gửi thông báo"));
  }),

  trainerBroadcast: asyncHandler(async (req: Request, res: Response) => {
    const { title, body } = req.body as { title: string; body: string };
    const result = await notificationService.broadcastToTrainerApprovedMembers(
      req.userId!,
      title,
      body
    );
    res.status(201).json(
      ApiResponse.success(result, `Đã gửi ${result.sent} thông báo tới học viên đã duyệt`)
    );
  }),

  adminBroadcast: asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as AdminBroadcastInput;
    const result = await notificationService.adminBroadcast(body);
    res.status(201).json(ApiResponse.success(result, `Đã gửi ${result.sent} thông báo`));
  }),

  markRead: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId!;
    await notificationService.markRead(req.params.id, userId);
    res.json(ApiResponse.success(null, "Đã đọc"));
  }),
};
