import type { Request, Response } from "express";
import { checkInService } from "../services/check-in.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const checkInController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await checkInService.list({
      page: req.query.page,
      limit: req.query.limit,
      memberId: req.query.memberId as string | undefined,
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

  listMine: asyncHandler(async (req: Request, res: Response) => {
    const result = await checkInService.listForMember(req.userId!, {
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

  createStaff: asyncHandler(async (req: Request, res: Response) => {
    const { memberId, note } = req.body as { memberId: string; note?: string };
    const row = await checkInService.staffCheckIn(memberId, note);
    res.status(201).json(ApiResponse.success(row, "Check-in thành công"));
  }),

  selfGymVisit: asyncHandler(async (req: Request, res: Response) => {
    const { note } = req.body as { note?: string };
    const row = await checkInService.memberGymVisitCheckIn(req.userId!, note);
    res.status(201).json(ApiResponse.success(row, "Đã xác nhận đến tập phòng hôm nay"));
  }),

  checkOut: asyncHandler(async (req: Request, res: Response) => {
    const row = await checkInService.checkOut(req.params.id);
    res.json(ApiResponse.success(row, "Check-out thành công"));
  }),
};
