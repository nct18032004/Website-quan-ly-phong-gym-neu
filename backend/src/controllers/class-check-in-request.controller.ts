import type { Request, Response } from "express";
import { classCheckInRequestService } from "../services/class-check-in-request.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const classCheckInRequestController = {
  request: asyncHandler(async (req: Request, res: Response) => {
    const { enrollmentId, memberNote } = req.body as { enrollmentId: string; memberNote?: string };
    const row = await classCheckInRequestService.requestForEnrollment(req.userId!, enrollmentId, memberNote);
    res.status(201).json(ApiResponse.success(row, "Đã gửi yêu cầu check-in lớp nhóm"));
  }),

  listMine: asyncHandler(async (req: Request, res: Response) => {
    const rows = await classCheckInRequestService.listMine(req.userId!);
    res.json(ApiResponse.success(rows));
  }),

  listPending: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole;
    const rows =
      role === "ADMIN" || role === "STAFF"
        ? await classCheckInRequestService.listPendingForStaff()
        : await classCheckInRequestService.listPendingForTrainer(req.userId!);
    res.json(ApiResponse.success(rows));
  }),

  review: asyncHandler(async (req: Request, res: Response) => {
    const { approve, note } = req.body as { approve: boolean; note?: string };
    const result = await classCheckInRequestService.review(
      req.userId!,
      req.userRole!,
      req.params.id,
      approve,
      note
    );
    res.json(ApiResponse.success(result, approve ? "Đã duyệt check-in" : "Đã từ chối"));
  }),
};
