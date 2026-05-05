import type { Request, Response } from "express";
import { articleTopicService } from "../services/article-topic.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const articleTopicController = {
  list: asyncHandler(async (_req: Request, res: Response) => {
    const rows = await articleTopicService.list();
    res.json(ApiResponse.success(rows));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const row = await articleTopicService.create(req.body);
    res.status(201).json(ApiResponse.success(row, "Đã tạo chủ đề"));
  }),
};
