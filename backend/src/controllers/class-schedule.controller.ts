import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { classScheduleService } from "../services/class-schedule.service";
import { getMemberAllowedGroupClassIds } from "../services/member-package-group-access.service";
import { getTrainerCreatableGroupClassIds } from "../services/trainer-package-group-access.service";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import { parsePagination } from "../utils/pagination";
import type { ClassScheduleStatus } from "@prisma/client";

async function requireTrainer(req: Request) {
  const trainer = await prisma.trainer.findUnique({ where: { userId: req.userId! } });
  if (!trainer) throw new AppError(404, "Không tìm thấy HLV", "NOT_FOUND");
  return trainer;
}

export const classScheduleController = {
  listCreatableGroupClasses: asyncHandler(async (req: Request, res: Response) => {
    const trainer = await requireTrainer(req);
    const ids = await getTrainerCreatableGroupClassIds(trainer.id);
    if (ids.length === 0) {
      return res.json(ApiResponse.success([]));
    }
    const groupClasses = await prisma.groupClass.findMany({
      where: { id: { in: ids }, isActive: true },
      select: { id: true, name: true, defaultDurationMinutes: true },
      orderBy: { name: "asc" },
    });
    res.json(ApiResponse.success(groupClasses));
  }),

  listMineTrainer: asyncHandler(async (req: Request, res: Response) => {
    const trainer = await requireTrainer(req);
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;
    const rows = await classScheduleService.listForTrainer(trainer.id, from, to);
    res.json(ApiResponse.success(rows));
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;
    let groupClassIds: string[] | undefined;
    if (req.userRole === "MEMBER") {
      const member = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");
      const allowed = await getMemberAllowedGroupClassIds(member.id);
      if (allowed.length === 0) {
        const { page, limit } = parsePagination({
          page: req.query.page,
          limit: req.query.limit,
        });
        return res.json(
          ApiResponse.paginated([], {
            page,
            limit,
            total: 0,
          })
        );
      }
      groupClassIds = allowed;
    }
    const result = await classScheduleService.list({
      page: req.query.page,
      limit: req.query.limit,
      from,
      to,
      status: req.query.status as ClassScheduleStatus | undefined,
      search: req.query.search as string | undefined,
      groupClassIds,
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
    const s = await classScheduleService.getById(req.params.id);
    if (req.userRole === "MEMBER") {
      const member = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!member) throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");
      const allowed = await getMemberAllowedGroupClassIds(member.id);
      if (!allowed.includes(s.groupClassId)) {
        throw new AppError(404, "Không tìm thấy lịch lớp", "NOT_FOUND");
      }
    } else if (req.userRole === "TRAINER") {
      const trainer = await requireTrainer(req);
      if (s.trainerId !== trainer.id) {
        throw new AppError(403, "Không đủ quyền xem lịch này", "FORBIDDEN");
      }
    }
    res.json(ApiResponse.success(s));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const groupClassId = String(body.groupClassId ?? "").trim();
    const roomName = String(body.roomName ?? "").trim();
    const startTime = new Date(String(body.startTime ?? ""));
    const endTime = new Date(String(body.endTime ?? ""));
    const maxCapacity = Number(body.maxCapacity);
    const minCapacity =
      body.minCapacity !== undefined && body.minCapacity !== null && body.minCapacity !== ""
        ? Number(body.minCapacity)
        : undefined;

    if (!groupClassId) throw new AppError(400, "Thiếu môn lớp", "VALIDATION");
    if (!roomName) throw new AppError(400, "Thiếu phòng", "VALIDATION");
    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
      throw new AppError(400, "Thời gian không hợp lệ", "VALIDATION");
    }
    if (endTime <= startTime) {
      throw new AppError(400, "Thời kết thúc phải sau thời bắt đầu", "VALIDATION");
    }
    if (!Number.isFinite(maxCapacity) || maxCapacity < 1) {
      throw new AppError(400, "Sức chứa không hợp lệ", "VALIDATION");
    }

    let trainerId: string | null | undefined =
      body.trainerId === null || body.trainerId === ""
        ? null
        : (body.trainerId as string | undefined);

    if (req.userRole === "TRAINER") {
      const trainer = await requireTrainer(req);
      const allowed = await getTrainerCreatableGroupClassIds(trainer.id);
      if (allowed.length === 0) {
        throw new AppError(
          403,
          "Bạn chưa được gán gói nào có quyền lớp nhóm — không thể tạo lịch buổi học. Liên hệ quản trị viên.",
          "FORBIDDEN"
        );
      }
      if (!allowed.includes(groupClassId)) {
        throw new AppError(
          403,
          "Môn lớp này không thuộc phạm vi gói bạn được phân công.",
          "FORBIDDEN"
        );
      }
      trainerId = trainer.id;
    } else if (req.userRole !== "ADMIN" && req.userRole !== "STAFF") {
      throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }

    const s = await classScheduleService.create({
      groupClassId,
      trainerId: trainerId ?? null,
      roomName,
      startTime,
      endTime,
      maxCapacity,
      minCapacity,
    });
    res.status(201).json(ApiResponse.success(s, "Tạo lịch lớp"));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const existing = await classScheduleService.getById(req.params.id);

    if (req.userRole === "TRAINER") {
      const trainer = await requireTrainer(req);
      if (existing.trainerId !== trainer.id) {
        throw new AppError(403, "Chỉ HLV phụ trách buổi này mới được cập nhật.", "FORBIDDEN");
      }
      const allowed = await getTrainerCreatableGroupClassIds(trainer.id);
      if (!allowed.includes(existing.groupClassId)) {
        throw new AppError(403, "Không còn quyền với môn lớp của buổi này.", "FORBIDDEN");
      }
    } else if (req.userRole !== "ADMIN" && req.userRole !== "STAFF") {
      throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }

    const data: {
      roomName?: string;
      startTime?: Date;
      endTime?: Date;
      maxCapacity?: number;
      minCapacity?: number;
    } = {};
    if (body.roomName !== undefined) {
      const r = String(body.roomName).trim();
      if (!r) throw new AppError(400, "Tên phòng không được để trống", "VALIDATION");
      data.roomName = r;
    }
    if (body.startTime !== undefined && body.startTime !== null && body.startTime !== "") {
      data.startTime = new Date(String(body.startTime));
      if (Number.isNaN(data.startTime.getTime())) {
        throw new AppError(400, "Thời bắt đầu không hợp lệ", "VALIDATION");
      }
    }
    if (body.endTime !== undefined && body.endTime !== null && body.endTime !== "") {
      data.endTime = new Date(String(body.endTime));
      if (Number.isNaN(data.endTime.getTime())) {
        throw new AppError(400, "Thời kết thúc không hợp lệ", "VALIDATION");
      }
    }
    if (body.maxCapacity !== undefined && body.maxCapacity !== null && body.maxCapacity !== "") {
      data.maxCapacity = Number(body.maxCapacity);
      if (!Number.isFinite(data.maxCapacity) || data.maxCapacity < 1) {
        throw new AppError(400, "Sức chứa không hợp lệ", "VALIDATION");
      }
    }
    if (body.minCapacity !== undefined && body.minCapacity !== null && body.minCapacity !== "") {
      data.minCapacity = Number(body.minCapacity);
    }

    if (
      Object.keys(data).length === 0
    ) {
      throw new AppError(400, "Không có trường nào để cập nhật", "VALIDATION");
    }

    const start = data.startTime ?? existing.startTime;
    const end = data.endTime ?? existing.endTime;
    if (end <= start) {
      throw new AppError(400, "Thời kết thúc phải sau thời bắt đầu", "VALIDATION");
    }

    const s = await classScheduleService.update(req.params.id, data);
    res.json(ApiResponse.success(s, "Đã cập nhật lịch lớp"));
  }),

  cancel: asyncHandler(async (req: Request, res: Response) => {
    const existing = await classScheduleService.getById(req.params.id);
    if (req.userRole === "TRAINER") {
      const trainer = await requireTrainer(req);
      if (existing.trainerId !== trainer.id) {
        throw new AppError(403, "Chỉ HLV phụ trách buổi này mới được hủy.", "FORBIDDEN");
      }
    } else if (req.userRole !== "ADMIN" && req.userRole !== "STAFF") {
      throw new AppError(403, "Không đủ quyền", "FORBIDDEN");
    }
    const s = await classScheduleService.cancel(req.params.id, req.body?.reason);
    res.json(ApiResponse.success(s, "Đã hủy lịch lớp"));
  }),
};
