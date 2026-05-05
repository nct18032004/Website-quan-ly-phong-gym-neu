import type { Request, Response } from "express";
import { trainerMemberApprovalService } from "../services/trainer-member-approval.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const trainerMemberApprovalController = {
  request: asyncHandler(async (req: Request, res: Response) => {
    const { trainerId, memberNote } = req.body as { trainerId: string; memberNote?: string };
    const row = await trainerMemberApprovalService.requestFromMember(
      trainerId,
      req.userId!,
      memberNote
    );
    res.status(201).json(ApiResponse.success(row, "Đã gửi yêu cầu tham gia HLV"));
  }),

  createByStaff: asyncHandler(async (req: Request, res: Response) => {
    const { trainerId, memberId } = req.body as { trainerId: string; memberId: string };
    const row = await trainerMemberApprovalService.createByStaff(trainerId, memberId);
    res.status(201).json(ApiResponse.success(row, "Đã tạo yêu cầu chờ HLV duyệt"));
  }),

  listForTrainer: asyncHandler(async (req: Request, res: Response) => {
    const status = req.query.status as "PENDING" | "APPROVED" | "REJECTED" | undefined;
    const rows = await trainerMemberApprovalService.listForTrainer(req.userId!, status);
    res.json(ApiResponse.success(rows));
  }),

  listMineMember: asyncHandler(async (req: Request, res: Response) => {
    const rows = await trainerMemberApprovalService.listMineAsMember(req.userId!);
    res.json(ApiResponse.success(rows));
  }),

  review: asyncHandler(async (req: Request, res: Response) => {
    const { approve } = req.body as { approve: boolean };
    const row = await trainerMemberApprovalService.review(req.userId!, req.params.id, approve);
    res.json(ApiResponse.success(row, approve ? "Đã chấp nhận" : "Đã từ chối"));
  }),
};
