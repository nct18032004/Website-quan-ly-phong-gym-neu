import { prisma } from "../config/prisma";

/** Ngày hiện tại theo lịch Việt Nam (YYYY-MM-DD). */
export function todayYmdVietnam(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Có ít nhất một gói ACTIVE còn hạn — dùng cho check-in phòng gym (tự xác nhận).
 */
export async function memberHasActiveSubscriptionForGym(memberId: string): Promise<boolean> {
  const ymd = todayYmdVietnam();
  const today = new Date(`${ymd}T00:00:00.000Z`);
  const n = await prisma.memberSubscription.count({
    where: {
      memberId,
      status: "ACTIVE",
      endDate: { gte: today },
    },
  });
  return n > 0;
}

/**
 * Danh sách groupClassId mà hội viên được xem lịch / đăng ký — hợp nhất từ mọi gói ACTIVE còn hạn có quyền lớp nhóm.
 * Với từng gói: nếu đã cấu hình `package_group_class_access` thì chỉ các môn đó; nếu chưa gán môn nào thì coi như
 * được tất cả môn lớp nhóm đang active (tránh lịch trống khi gói bật “lớp nhóm” nhưng chưa whitelist).
 */
export async function getMemberAllowedGroupClassIds(memberId: string): Promise<string[]> {
  const ymd = todayYmdVietnam();
  const today = new Date(`${ymd}T00:00:00.000Z`);

  const subs = await prisma.memberSubscription.findMany({
    where: {
      memberId,
      status: "ACTIVE",
      endDate: { gte: today },
    },
    include: {
      package: {
        select: {
          id: true,
          includesGroupClasses: true,
        },
      },
    },
  });

  const packageIds = [
    ...new Set(
      subs.filter((s) => s.package.includesGroupClasses).map((s) => s.packageId)
    ),
  ];
  if (packageIds.length === 0) {
    return [];
  }

  const [links, activeGroupClasses] = await Promise.all([
    prisma.packageGroupClassAccess.findMany({
      where: { packageId: { in: packageIds } },
      select: { packageId: true, groupClassId: true },
    }),
    prisma.groupClass.findMany({
      where: { isActive: true },
      select: { id: true },
    }),
  ]);

  const allActiveIds = activeGroupClasses.map((g) => g.id);
  const idsByPackage = new Map<string, string[]>();
  for (const pid of packageIds) {
    idsByPackage.set(pid, []);
  }
  for (const l of links) {
    const arr = idsByPackage.get(l.packageId);
    if (arr) arr.push(l.groupClassId);
  }

  const allowed = new Set<string>();
  for (const pid of packageIds) {
    const forPkg = idsByPackage.get(pid) ?? [];
    if (forPkg.length === 0) {
      for (const id of allActiveIds) allowed.add(id);
    } else {
      for (const id of forPkg) allowed.add(id);
    }
  }

  return [...allowed];
}
