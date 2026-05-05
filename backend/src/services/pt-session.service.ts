import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";

export class PtSessionService {
  async list(query: { page?: unknown; limit?: unknown; trainerId?: string; memberId?: string }) {
    const { page, limit, skip } = parsePagination(query);
    const where = {
      ...(query.trainerId ? { trainerId: query.trainerId } : {}),
      ...(query.memberId ? { memberId: query.memberId } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.ptSession.findMany({
        where,
        skip,
        take: limit,
        include: { booking: true, trainer: true, member: true },
        orderBy: { completedAt: "desc" },
      }),
      prisma.ptSession.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async completeFromBooking(
    bookingId: string,
    data: { trainerRating?: number; memberFeedback?: string }
  ) {
    const booking = await prisma.ptBooking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new AppError(404, "Không tìm thấy booking", "NOT_FOUND");
    if (booking.status !== "CONFIRMED") {
      throw new AppError(400, "Booking chưa được xác nhận", "INVALID_STATE");
    }
    const existing = await prisma.ptSession.findUnique({ where: { bookingId } });
    if (existing) throw new AppError(409, "Buổi PT đã được ghi nhận", "DUPLICATE");

    return prisma.$transaction(async (tx) => {
      const session = await tx.ptSession.create({
        data: {
          bookingId,
          trainerId: booking.trainerId,
          memberId: booking.memberId,
          completedAt: new Date(),
          trainerRating: data.trainerRating,
          memberFeedback: data.memberFeedback,
        },
      });
      await tx.ptBooking.update({
        where: { id: bookingId },
        data: { status: "COMPLETED" },
      });
      return session;
    });
  }
}

export const ptSessionService = new PtSessionService();
