import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";
import { parsePagination } from "../utils/pagination";
import type { AnnouncementStatus } from "@prisma/client";

function slugify(title: string) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export class PackageAnnouncementService {
  async listPublished(query: { page?: unknown; limit?: unknown }) {
    const { page, limit, skip } = parsePagination(query);
    const where = { status: "PUBLISHED" as AnnouncementStatus };
    const [items, total] = await Promise.all([
      prisma.packageAnnouncement.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ eventDate: "desc" }, { publishedAt: "desc" }],
        include: {
          package: { select: { id: true, name: true, slug: true, price: true } },
        },
      }),
      prisma.packageAnnouncement.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async listAdmin(query: { page?: unknown; limit?: unknown; status?: AnnouncementStatus }) {
    const { page, limit, skip } = parsePagination(query);
    const where = query.status ? { status: query.status } : {};
    const [items, total] = await Promise.all([
      prisma.packageAnnouncement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          package: { select: { id: true, name: true, slug: true } },
        },
      }),
      prisma.packageAnnouncement.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async create(data: {
    title: string;
    slug?: string;
    summary?: string;
    body?: string;
    eventDate?: Date | string | null;
    trainerDisplayName?: string | null;
    packageId?: string | null;
    ctaLabel?: string | null;
    status?: AnnouncementStatus;
  }) {
    const slug = data.slug?.trim() || `${slugify(data.title)}-${Date.now().toString(36)}`;
    return prisma.packageAnnouncement.create({
      data: {
        title: data.title,
        slug,
        summary: data.summary,
        body: data.body,
        eventDate: data.eventDate ? new Date(data.eventDate) : undefined,
        trainerDisplayName: data.trainerDisplayName,
        packageId: data.packageId ?? undefined,
        ctaLabel: data.ctaLabel,
        status: data.status ?? "DRAFT",
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      title: string;
      slug: string;
      summary: string | null;
      body: string | null;
      eventDate: Date | string | null;
      trainerDisplayName: string | null;
      packageId: string | null;
      ctaLabel: string | null;
      status: AnnouncementStatus;
    }>
  ) {
    const existing = await prisma.packageAnnouncement.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, "Không tìm thấy", "NOT_FOUND");
    return prisma.packageAnnouncement.update({
      where: { id },
      data: {
        ...("title" in data && data.title !== undefined ? { title: data.title } : {}),
        ...("slug" in data && data.slug !== undefined ? { slug: data.slug } : {}),
        ...("summary" in data ? { summary: data.summary } : {}),
        ...("body" in data ? { body: data.body } : {}),
        ...("eventDate" in data
          ? { eventDate: data.eventDate ? new Date(data.eventDate) : null }
          : {}),
        ...("trainerDisplayName" in data ? { trainerDisplayName: data.trainerDisplayName } : {}),
        ...("packageId" in data ? { packageId: data.packageId } : {}),
        ...("ctaLabel" in data ? { ctaLabel: data.ctaLabel } : {}),
        ...("status" in data && data.status !== undefined ? { status: data.status } : {}),
      },
    });
  }

  async publish(id: string) {
    return prisma.packageAnnouncement.update({
      where: { id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
  }

  async remove(id: string) {
    await prisma.packageAnnouncement.delete({ where: { id } });
  }
}

export const packageAnnouncementService = new PackageAnnouncementService();
