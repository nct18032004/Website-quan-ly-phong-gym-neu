import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { memberSubscriptionService } from "../services/member-subscription.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import type { SubscriptionStatus } from "@prisma/client";

export const memberSubscriptionController = {
  createMine: asyncHandler(async (req: Request, res: Response) => {
    if (req.userRole !== "MEMBER") {
      throw new AppError(403, "Chỉ hội viên đăng ký gói tại đây", "FORBIDDEN");
    }
    const member = await prisma.member.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    }
    const { packageId, discountCode } = req.body as { packageId: string; discountCode?: string };
    const result = await memberSubscriptionService.create({
      memberId: member.id,
      packageId,
      discountCode,
    });
    res.status(201).json(ApiResponse.success(result, "Đã tạo đăng ký & hóa đơn"));
  }),

  listMine: asyncHandler(async (req: Request, res: Response) => {
    if (req.userRole !== "MEMBER") {
      throw new AppError(403, "Chỉ hội viên xem đăng ký của mình", "FORBIDDEN");
    }
    const member = await prisma.member.findUnique({
      where: { userId: req.userId! },
      select: { id: true },
    });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hồ sơ hội viên", "NOT_FOUND");
    }
    const result = await memberSubscriptionService.listForMember(member.id, {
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

  create: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole!;
    if (role !== "ADMIN" && role !== "STAFF") {
      throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }
    const result = await memberSubscriptionService.create(req.body, {
      activateImmediately: true,
      paymentMethod: "CASH",
    });
    res.status(201).json(ApiResponse.success(result, "Tạo đăng ký thành công (đã kích hoạt ngay)"));
  }),

  listByMember: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole!;
    if (role === "MEMBER") {
      const m = await prisma.member.findUnique({
        where: { userId: req.userId! },
        select: { id: true },
      });
      if (!m || m.id !== req.params.memberId) {
        throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
      }
    } else if (role !== "ADMIN" && role !== "STAFF") {
      throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }

    const result = await memberSubscriptionService.listForMember(req.params.memberId, {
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

  listAll: asyncHandler(async (req: Request, res: Response) => {
    const result = await memberSubscriptionService.listAll({
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status as SubscriptionStatus | undefined,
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
    const s = await memberSubscriptionService.getById(req.params.id);
    const role = req.userRole!;
    if (role === "MEMBER") {
      const m = await prisma.member.findUnique({
        where: { userId: req.userId! },
        select: { id: true },
      });
      if (!m || s.memberId !== m.id) {
        throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
      }
    } else if (role !== "ADMIN" && role !== "STAFF") {
      throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }
    res.json(ApiResponse.success(s));
  }),
};
