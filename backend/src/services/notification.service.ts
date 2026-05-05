import type { NotificationType, UserRole } from "@prisma/client";
import { prisma } from "../config/prisma";
import { parsePagination } from "../utils/pagination";

export type NotifyPayload = { userId: string; title: string; body: string; type: NotificationType };

export class NotificationService {
  async listForUser(userId: string, query: { page?: unknown; limit?: unknown; unreadOnly?: boolean }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      userId,
      ...(query.unreadOnly ? { isRead: false } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.notification.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async create(data: { userId: string; title: string; body: string; type: NotificationType }) {
    return prisma.notification.create({ data });
  }

  /** Gửi thông báo không làm gián đoạn luồng nghiệp vụ nếu ghi DB thất bại. */
  sendSafe(input: NotifyPayload): Promise<void> {
    return prisma.notification
      .create({
        data: {
          userId: input.userId,
          title: input.title.slice(0, 200),
          body: input.body.slice(0, 8000),
          type: input.type,
        },
      })
      .then(() => undefined)
      .catch((e) => {
        console.error("[notification.sendSafe]", e);
      });
  }

  async markRead(id: string, userId: string) {
    return prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
  }

  /** Gửi thông báo tới học viên đã được HLV phê duyệt (theo SPEC UC-05). */
  async broadcastToTrainerApprovedMembers(trainerUserId: string, title: string, body: string) {
    const trainer = await prisma.trainer.findUnique({ where: { userId: trainerUserId } });
    if (!trainer) {
      return { sent: 0 };
    }
    const approvals = await prisma.trainerMemberApproval.findMany({
      where: { trainerId: trainer.id, status: "APPROVED" },
      select: { member: { select: { userId: true } } },
    });
    const userIds = [...new Set(approvals.map((a) => a.member.userId))];
    if (userIds.length === 0) {
      return { sent: 0 };
    }
    await prisma.$transaction(
      userIds.map((userId) =>
        prisma.notification.create({
          data: {
            userId,
            title: title.slice(0, 200),
            body: body.slice(0, 8000),
            type: "CLASS_REMINDER",
          },
        })
      )
    );
    return { sent: userIds.length };
  }

  /**
   * Admin/Staff: gửi hàng loạt — toàn hệ thống (user đang hoạt động), theo role, hoặc danh sách user.
   */
  async adminBroadcast(params: {
    scope: "ALL" | "ROLES" | "USERS";
    roles?: UserRole[];
    userIds?: string[];
    title: string;
    body: string;
    type: NotificationType;
  }) {
    const title = params.title.slice(0, 200);
    const body = params.body.slice(0, 8000);
    const { type } = params;

    let userIds: string[] = [];

    if (params.scope === "ALL") {
      const rows = await prisma.user.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      userIds = rows.map((r) => r.id);
    } else if (params.scope === "ROLES") {
      const roles = params.roles ?? [];
      const rows = await prisma.user.findMany({
        where: { isActive: true, role: { in: roles } },
        select: { id: true },
      });
      userIds = rows.map((r) => r.id);
    } else {
      const raw = [...new Set(params.userIds ?? [])];
      const rows = await prisma.user.findMany({
        where: { id: { in: raw } },
        select: { id: true },
      });
      userIds = rows.map((r) => r.id);
    }

    if (userIds.length === 0) {
      return { sent: 0 };
    }

    const chunk = 400;
    for (let i = 0; i < userIds.length; i += chunk) {
      const slice = userIds.slice(i, i + chunk);
      await prisma.notification.createMany({
        data: slice.map((userId) => ({ userId, title, body, type })),
      });
    }

    return { sent: userIds.length };
  }
}

export const notificationService = new NotificationService();
