import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { invoiceService } from "../services/invoice.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { InvoiceStatus } from "@prisma/client";

export const invoiceController = {
  listMine: asyncHandler(async (req: Request, res: Response) => {
    const m = await prisma.member.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!m) {
      throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    }
    const result = await invoiceService.list({
      page: req.query.page,
      limit: req.query.limit,
      memberId: m.id,
      status: req.query.status as InvoiceStatus | undefined,
      search: undefined,
    });
    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const result = await invoiceService.list({
      page: req.query.page,
      limit: req.query.limit,
      memberId: req.query.memberId as string | undefined,
      status: req.query.status as InvoiceStatus | undefined,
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
    const inv = await invoiceService.getById(req.params.id);
    res.json(ApiResponse.success(inv));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const inv = await invoiceService.createDraft(req.body);
    res.status(201).json(ApiResponse.success(inv, "Tạo hóa đơn thành công"));
  }),
};
