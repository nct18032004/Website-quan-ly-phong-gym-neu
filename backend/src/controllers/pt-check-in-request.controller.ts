import type { Request, Response } from "express";
import { ptCheckInRequestService } from "../services/pt-check-in-request.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const ptCheckInRequestController = {
  request: asyncHandler(async (req: Request, res: Response) => {
    const { bookingId } = req.body as { bookingId: string };
    const row = await ptCheckInRequestService.requestForBooking(req.userId!, bookingId);
    res.status(201).json(ApiResponse.success(row, "Đã gửi yêu cầu check-in PT"));
  }),

  listMine: asyncHandler(async (req: Request, res: Response) => {
    const rows = await ptCheckInRequestService.listMine(req.userId!);
    res.json(ApiResponse.success(rows));
  }),

  listPendingTrainer: asyncHandler(async (req: Request, res: Response) => {
    const rows = await ptCheckInRequestService.listPendingForTrainer(req.userId!);
    res.json(ApiResponse.success(rows));
  }),

  review: asyncHandler(async (req: Request, res: Response) => {
    const { approve, note } = req.body as { approve: boolean; note?: string };
    const row = await ptCheckInRequestService.review(req.userId!, req.params.id, approve, note);
    res.json(ApiResponse.success(row, approve ? "Đã duyệt check-in" : "Đã từ chối"));
  }),
};
