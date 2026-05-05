import { prisma } from "../config/prisma";

/**
 * Các môn lớp nhóm mà HLV được phép **tạo lịch buổi học** — hợp nhất từ mọi gói có `includesGroupClasses`
 * mà admin đã gán HLV qua `package_trainer_assignments`. Logic whitelist giống hội viên (theo gói).
 */
export async function getTrainerCreatableGroupClassIds(trainerId: string): Promise<string[]> {
  const assignments = await prisma.packageTrainerAssignment.findMany({
    where: { trainerId },
    include: {
      package: {
        select: { id: true, includesGroupClasses: true },
      },
    },
  });

  const packageIds = [
    ...new Set(
      assignments.filter((a) => a.package.includesGroupClasses).map((a) => a.packageId)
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
