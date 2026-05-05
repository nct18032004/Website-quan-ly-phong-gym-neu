import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";

const VN_TZ = "Asia/Ho_Chi_Minh";

function dayKeyVN(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: VN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function ymdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function vnRangeBounds(fromYmd: string, toYmd: string): { start: Date; end: Date } {
  return {
    start: new Date(`${fromYmd}T00:00:00+07:00`),
    end: new Date(`${toYmd}T23:59:59.999+07:00`),
  };
}

function enumerateDayKeys(start: Date, end: Date): string[] {
  const keys: string[] = [];
  const nDays = Math.max(1, Math.ceil((end.getTime() - start.getTime() + 1) / 86400000));
  for (let i = 0; i < nDays; i++) {
    const t = new Date(start.getTime() + i * 86400000);
    keys.push(dayKeyVN(t));
  }
  return keys;
}

export class ReportService {
  async dashboardSummary() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalMembers,
      activeSubscriptions,
      revenueAgg,
      checkInsToday,
    ] = await Promise.all([
      prisma.member.count(),
      prisma.memberSubscription.count({ where: { status: "ACTIVE" } }),
      prisma.payment.aggregate({
        where: { status: "COMPLETED", paidAt: { gte: today, lt: tomorrow } },
        _sum: { amount: true },
      }),
      prisma.checkIn.count({
        where: { checkedInAt: { gte: today, lt: tomorrow } },
      }),
    ]);

    return {
      totalMembers,
      activeSubscriptions,
      revenueToday: revenueAgg._sum.amount ?? 0,
      checkInsToday,
    };
  }

  /**
   * Báo cáo chi tiết cho admin — khoảng thời gian theo lịch VN (+7).
   * Mặc định: tháng hiện tại (theo giờ máy chủ local calendar).
   */
  async dashboardAnalytics(fromYmd?: string, toYmd?: string) {
    const ymdRe = /^\d{4}-\d{2}-\d{2}$/;
    const now = new Date();
    let from: string;
    let to: string;

    if (fromYmd && toYmd && ymdRe.test(fromYmd) && ymdRe.test(toYmd)) {
      from = fromYmd;
      to = toYmd;
    } else {
      const y = now.getFullYear();
      const m = now.getMonth();
      const first = new Date(y, m, 1);
      const last = new Date(y, m + 1, 0);
      from = ymdLocal(first);
      to = ymdLocal(last);
    }

    if (from > to) {
      const t = from;
      from = to;
      to = t;
    }

    const { start, end } = vnRangeBounds(from, to);
    const spanDays = Math.ceil((end.getTime() - start.getTime() + 1) / 86400000);
    if (spanDays > 370) {
      throw new AppError(400, "Khoảng thời gian tối đa 370 ngày.", "RANGE_TOO_LONG");
    }

    const dayKeys = enumerateDayKeys(start, end);

    const [
      totalMembers,
      activeSubscriptions,
      payments,
      checkIns,
      newMembers,
      ptBookings,
      enrollments,
      subsByPackage,
      revenueByMethodAgg,
    ] = await Promise.all([
      prisma.member.count(),
      prisma.memberSubscription.count({ where: { status: "ACTIVE" } }),
      prisma.payment.findMany({
        where: { status: "COMPLETED", paidAt: { gte: start, lte: end } },
        select: { amount: true, paidAt: true, method: true },
      }),
      prisma.checkIn.findMany({
        where: { checkedInAt: { gte: start, lte: end } },
        select: { checkedInAt: true },
      }),
      prisma.member.findMany({
        where: { createdAt: { gte: start, lte: end } },
        select: { createdAt: true },
      }),
      prisma.ptBooking.count({
        where: { scheduledStart: { gte: start, lte: end } },
      }),
      prisma.classEnrollment.count({
        where: { enrolledAt: { gte: start, lte: end } },
      }),
      prisma.memberSubscription.groupBy({
        by: ["packageId"],
        where: { createdAt: { gte: start, lte: end } },
        _count: { _all: true },
      }),
      prisma.payment.groupBy({
        by: ["method"],
        where: { status: "COMPLETED", paidAt: { gte: start, lte: end } },
        _sum: { amount: true },
      }),
    ]);

    const revenueInRange = payments.reduce((s, p) => s + Number(p.amount), 0);
    const paymentsCount = payments.length;

    const byDayRevenue: Record<string, number> = Object.fromEntries(dayKeys.map((k) => [k, 0]));
    const byDayCheckIns: Record<string, number> = Object.fromEntries(dayKeys.map((k) => [k, 0]));
    const byDayNewMembers: Record<string, number> = Object.fromEntries(dayKeys.map((k) => [k, 0]));
    const byDayPaymentCount: Record<string, number> = Object.fromEntries(dayKeys.map((k) => [k, 0]));

    for (const p of payments) {
      if (!p.paidAt) continue;
      const k = dayKeyVN(p.paidAt);
      if (byDayRevenue[k] !== undefined) {
        byDayRevenue[k] += Number(p.amount);
        byDayPaymentCount[k] += 1;
      }
    }
    for (const c of checkIns) {
      const k = dayKeyVN(c.checkedInAt);
      if (byDayCheckIns[k] !== undefined) byDayCheckIns[k] += 1;
    }
    for (const m of newMembers) {
      const k = dayKeyVN(m.createdAt);
      if (byDayNewMembers[k] !== undefined) byDayNewMembers[k] += 1;
    }

    const seriesByDay = dayKeys.map((date) => ({
      date,
      revenue: byDayRevenue[date] ?? 0,
      checkIns: byDayCheckIns[date] ?? 0,
      newMembers: byDayNewMembers[date] ?? 0,
      paymentsCount: byDayPaymentCount[date] ?? 0,
    }));

    const packageIds = subsByPackage.map((r) => r.packageId);
    const packages =
      packageIds.length > 0
        ? await prisma.membershipPackage.findMany({
            where: { id: { in: packageIds } },
            select: { id: true, name: true },
          })
        : [];
    const nameById = new Map(packages.map((p) => [p.id, p.name]));
    const topPackages = subsByPackage
      .map((r) => ({
        packageId: r.packageId,
        name: nameById.get(r.packageId) ?? r.packageId,
        count: r._count._all,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const methodLabels: Record<string, string> = {
      CASH: "Tiền mặt",
      BANK_TRANSFER: "Chuyển khoản",
      VNPAY: "VNPAY",
      OTHER: "Khác",
    };
    const revenueByMethod = revenueByMethodAgg.map((r) => ({
      method: r.method,
      label: methodLabels[r.method] ?? r.method,
      amount: Number(r._sum.amount ?? 0),
    }));

    return {
      range: { from, to, timezone: VN_TZ },
      summary: {
        totalMembers,
        activeSubscriptions,
        revenueInRange,
        checkInsInRange: checkIns.length,
        newMembersInRange: newMembers.length,
        paymentsCount,
        ptBookingsInRange: ptBookings,
        classEnrollmentsInRange: enrollments,
      },
      seriesByDay,
      revenueByMethod,
      topPackages,
    };
  }

  async memberOverview(memberId: string) {
    const now = new Date();
    const ymd = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const today = new Date(`${ymd}T00:00:00.000Z`);
    const activeSubscriptions = await prisma.memberSubscription.findMany({
      where: {
        memberId,
        status: { in: ["ACTIVE", "SUSPENDED"] },
        endDate: { gte: today },
      },
      include: {
        package: {
          select: {
            id: true,
            name: true,
            slug: true,
            includesGroupClasses: true,
            ptSessionsIncluded: true,
            maxGroupClassesPerMonth: true,
            packageType: true,
          },
        },
      },
      orderBy: { endDate: "desc" },
    });
    const pendingRaw = await prisma.memberSubscription.findMany({
      where: { memberId, status: "PENDING_PAYMENT" },
      include: {
        package: { select: { id: true, name: true, slug: true } },
        invoices: {
          where: { status: "PENDING" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, invoiceNumber: true, totalAmount: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    const pendingPaymentSubscriptions = pendingRaw.map((s) => ({
      id: s.id,
      package: s.package,
      pendingInvoice: s.invoices[0]
        ? {
            id: s.invoices[0].id,
            invoiceNumber: s.invoices[0].invoiceNumber,
            totalAmount: s.invoices[0].totalAmount,
          }
        : null,
    }));
    const upcomingPtBookings = await prisma.ptBooking.count({
      where: {
        memberId,
        status: { in: ["PENDING", "CONFIRMED"] },
        scheduledStart: { gte: now },
      },
    });
    const pendingTrainerApprovals = await prisma.trainerMemberApproval.count({
      where: { memberId, status: "PENDING" },
    });
    return {
      activeSubscriptions,
      pendingPaymentSubscriptions,
      upcomingPtBookings,
      pendingTrainerApprovals,
    };
  }

  /** Tổng quan nhanh cho màn hình HLV (dashboard). */
  async trainerOverview(trainerId: string) {
    const now = new Date();
    const ymd = new Intl.DateTimeFormat("en-CA", {
      timeZone: VN_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const { start: todayStart, end: todayEnd } = vnRangeBounds(ymd, ymd);

    const [
      pendingMemberApprovals,
      upcomingPtBookings,
      pendingPtCheckIns,
      pendingClassCheckIns,
      classSessionsToday,
      approvedStudentsCount,
      assignedPackagesCount,
    ] = await Promise.all([
      prisma.trainerMemberApproval.count({ where: { trainerId, status: "PENDING" } }),
      prisma.ptBooking.count({
        where: {
          trainerId,
          status: { in: ["PENDING", "CONFIRMED"] },
          scheduledStart: { gte: now },
        },
      }),
      prisma.ptCheckInRequest.count({ where: { trainerId, status: "PENDING" } }),
      prisma.classCheckInRequest.count({
        where: {
          status: "PENDING",
          OR: [{ trainerId }, { schedule: { trainerId } }],
        },
      }),
      prisma.classSchedule.count({
        where: {
          trainerId,
          startTime: { gte: todayStart, lte: todayEnd },
          status: { in: ["SCHEDULED", "COMPLETED"] },
        },
      }),
      prisma.trainerMemberApproval.count({ where: { trainerId, status: "APPROVED" } }),
      prisma.packageTrainerAssignment.count({ where: { trainerId } }),
    ]);

    return {
      pendingMemberApprovals,
      upcomingPtBookings,
      pendingPtCheckIns,
      pendingClassCheckIns,
      classSessionsToday,
      approvedStudentsCount,
      assignedPackagesCount,
    };
  }
}

export const reportService = new ReportService();
