import type { Request, Response } from "express";
import { ptSessionService } from "../services/pt-session.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";

export const ptSessionController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await ptSessionService.list({
      page: req.query.page,
      limit: req.query.limit,
      trainerId: req.query.trainerId as string | undefined,
      memberId: req.query.memberId as string | undefined,
    });
    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),

  complete: asyncHandler(async (req: Request, res: Response) => {
    const s = await ptSessionService.completeFromBooking(req.params.bookingId, req.body);
    res.status(201).json(ApiResponse.success(s, "Hoàn thành buổi PT"));
  }),
};
