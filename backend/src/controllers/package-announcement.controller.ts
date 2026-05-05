import type { Request, Response } from "express";
import { packageAnnouncementService } from "../services/package-announcement.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { AnnouncementStatus } from "@prisma/client";

export const packageAnnouncementController = {
  listPublished: asyncHandler(async (req: Request, res: Response) => {
    const result = await packageAnnouncementService.listPublished({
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

  listAdmin: asyncHandler(async (req: Request, res: Response) => {
    const result = await packageAnnouncementService.listAdmin({
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status as AnnouncementStatus | undefined,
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
    const row = await packageAnnouncementService.create(req.body);
    res.status(201).json(ApiResponse.success(row, "Đã tạo tin"));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const row = await packageAnnouncementService.update(req.params.id, req.body);
    res.json(ApiResponse.success(row, "Đã cập nhật"));
  }),

  publish: asyncHandler(async (req: Request, res: Response) => {
    const row = await packageAnnouncementService.publish(req.params.id);
    res.json(ApiResponse.success(row, "Đã xuất bản"));
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await packageAnnouncementService.remove(req.params.id);
    res.json(ApiResponse.success(null, "Đã xóa"));
  }),
};
