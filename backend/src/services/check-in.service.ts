import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { memberHasActiveSubscriptionForGym } from "./member-package-group-access.service";
import { parsePagination } from "../utils/pagination";

function startEndOfLocalDay(d = new Date()) {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return { start, end };
}

export class CheckInService {
  async list(query: { page?: unknown; limit?: unknown; memberId?: string; search?: string }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.memberId ? { memberId: query.memberId } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { member: { memberCode: { contains: query.search.trim() } } },
              { member: { user: { fullName: { contains: query.search.trim() } } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.checkIn.findMany({
        where,
        skip,
        take: limit,
        include: { member: { include: { user: { select: { fullName: true } } } } },
        orderBy: { checkedInAt: "desc" },
      }),
      prisma.checkIn.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async listForMember(memberUserId: string, query: { page?: unknown; limit?: unknown }) {
    const member = await prisma.member.findUnique({ where: { userId: memberUserId } });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");
    }
    const { page, limit, skip } = parsePagination(query);
    const where = { memberId: member.id };
    const [items, total] = await Promise.all([
      prisma.checkIn.findMany({
        where,
        skip,
        take: limit,
        orderBy: { checkedInAt: "desc" },
      }),
      prisma.checkIn.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  /** Ghi nhận tại quầy (ADMIN/STAFF). */
  async staffCheckIn(memberId: string, note?: string) {
    return prisma.checkIn.create({
      data: {
        memberId,
        checkedInAt: new Date(),
        source: "STAFF_MANUAL",
        ...(note?.trim() ? { note: note.trim() } : {}),
      },
    });
  }

  /**
   * Hội viên tự xác nhận đã đến tập phòng trong ngày (không thay thế check-in lớp nhóm — lớp gửi yêu cầu HLV).
   * Tối đa một bản ghi MEMBER_GYM_VISIT / ngày (theo giờ local server).
   */
  async memberGymVisitCheckIn(memberUserId: string, note?: string) {
    const member = await prisma.member.findUnique({ where: { userId: memberUserId } });
    if (!member) {
      throw new AppError(404, "Không tìm thấy hội viên", "NOT_FOUND");
    }
    const allowed = await memberHasActiveSubscriptionForGym(member.id);
    if (!allowed) {
      throw new AppError(
        403,
        "Chỉ hội viên có ít nhất một gói tập đang hiệu lực (ACTIVE) mới được check-in phòng gym. Đăng ký gói tại mục Gói tập — lễ tân vẫn có thể ghi nhận tại quầy khi cần.",
        "NO_ACTIVE_SUBSCRIPTION"
      );
    }
    const { start, end } = startEndOfLocalDay();
    const existing = await prisma.checkIn.findFirst({
      where: {
        memberId: member.id,
        source: "MEMBER_GYM_VISIT",
        checkedInAt: { gte: start, lte: end },
      },
    });
    if (existing) {
      throw new AppError(
        409,
        "Hôm nay bạn đã xác nhận đến tập phòng. Check-in buổi lớp nhóm vui lòng gửi trong mục Lịch của tôi.",
        "ALREADY_CHECKED_IN_TODAY"
      );
    }
    return prisma.checkIn.create({
      data: {
        memberId: member.id,
        checkedInAt: new Date(),
        source: "MEMBER_GYM_VISIT",
        ...(note?.trim() ? { note: note.trim() } : {}),
      },
    });
  }

  async checkOut(checkInId: string) {
    return prisma.checkIn.update({
      where: { id: checkInId },
      data: { checkedOutAt: new Date() },
    });
  }
}

export const checkInService = new CheckInService();
