import { prisma } from "../config/prisma";
import { parsePagination } from "../utils/pagination";
import { AppError } from "../errors/AppError";
import type { ArticleStatus } from "@prisma/client";

export class ArticleService {
  async list(query: {
    page?: unknown;
    limit?: unknown;
    search?: string;
    topicId?: string;
    includeDrafts?: boolean;
    role: string;
    userId?: string;
  }) {
    const { page, limit, skip } = parsePagination(query);
    const search = query.search?.trim();

    const statusFilter =
      query.role === "ADMIN" && query.includeDrafts
        ? undefined
        : ("PUBLISHED" as ArticleStatus);

    const where: Record<string, unknown> = {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(query.topicId ? { topicId: query.topicId } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search } },
              { summary: { contains: search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.article.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          coverImageUrl: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          topicId: true,
          author: { select: { fullName: true } },
          topic: { select: { id: true, name: true, slug: true } },
        },
      }),
      prisma.article.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getById(id: string, role: string) {
    const article = await prisma.article.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, fullName: true } },
        topic: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!article) throw new AppError(404, "Không tìm thấy bài viết", "NOT_FOUND");

    if (role !== "ADMIN" && article.status !== "PUBLISHED") {
      throw new AppError(404, "Không tìm thấy bài viết", "NOT_FOUND");
    }

    return article;
  }

  async create(data: {
    authorId: string;
    title: string;
    slug?: string;
    summary?: string;
    content: string;
    coverImageUrl?: string | null;
    topicId?: string | null;
    status: ArticleStatus;
  }) {
    return prisma.article.create({
      data: {
        title: data.title,
        slug: data.slug || undefined,
        summary: data.summary || undefined,
        content: data.content,
        coverImageUrl: data.coverImageUrl ?? undefined,
        topicId: data.topicId ?? undefined,
        status: data.status,
        authorId: data.authorId,
      },
      include: {
        author: { select: { fullName: true } },
        topic: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async update(id: string, data: {
    title?: string;
    slug?: string | null;
    summary?: string | null;
    content?: string;
    coverImageUrl?: string | null;
    topicId?: string | null;
    status?: ArticleStatus;
  }) {
    const exists = await prisma.article.findUnique({ where: { id } });
    if (!exists) throw new AppError(404, "Không tìm thấy bài viết", "NOT_FOUND");

    return prisma.article.update({
      where: { id },
      data: {
        ...(data.title != null ? { title: data.title } : {}),
        ...(data.slug !== undefined ? { slug: data.slug || null } : {}),
        ...(data.summary !== undefined ? { summary: data.summary || null } : {}),
        ...(data.content != null ? { content: data.content } : {}),
        ...(data.coverImageUrl !== undefined ? { coverImageUrl: data.coverImageUrl } : {}),
        ...(data.topicId !== undefined ? { topicId: data.topicId } : {}),
        ...(data.status != null ? { status: data.status } : {}),
      },
      include: {
        author: { select: { fullName: true } },
        topic: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async publish(id: string, publish: boolean) {
    const exists = await prisma.article.findUnique({ where: { id } });
    if (!exists) throw new AppError(404, "Không tìm thấy bài viết", "NOT_FOUND");

    return prisma.article.update({
      where: { id },
      data: { status: publish ? "PUBLISHED" : "DRAFT" },
      include: {
        author: { select: { fullName: true } },
        topic: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async remove(id: string) {
    const exists = await prisma.article.findUnique({ where: { id } });
    if (!exists) throw new AppError(404, "Không tìm thấy bài viết", "NOT_FOUND");
    await prisma.article.delete({ where: { id } });
    return { id };
  }

  async saveForMember(articleId: string, memberId: string) {
    const article = await prisma.article.findUnique({ where: { id: articleId } });
    if (!article) throw new AppError(404, "Không tìm thấy bài viết", "NOT_FOUND");
    if (article.status !== "PUBLISHED") throw new AppError(400, "Chỉ có thể lưu bài viết đã đăng", "INVALID");

    const existing = await prisma.memberArticleSave.findFirst({
      where: { articleId, memberId },
    });

    if (existing) return existing;

    return prisma.memberArticleSave.create({
      data: { articleId, memberId },
    });
  }

  async unsaveForMember(articleId: string, memberId: string) {
    return prisma.memberArticleSave.deleteMany({ where: { articleId, memberId } });
  }

  async listSavedForMember(query: { page?: unknown; limit?: unknown; memberId: string }) {
    const { page, limit, skip } = parsePagination(query);

    const where = { memberId: query.memberId };

    const [items, total] = await Promise.all([
      prisma.memberArticleSave.findMany({
        where,
        skip,
        take: limit,
        orderBy: { savedAt: "desc" },
        include: {
          article: {
            select: {
              id: true,
              title: true,
              slug: true,
              summary: true,
              status: true,
              createdAt: true,
              updatedAt: true,
              author: { select: { fullName: true } },
            },
          },
        },
      }),
      prisma.memberArticleSave.count({ where }),
    ]);

    // Trả về dạng phẳng để frontend dễ render
    return {
      items: items.map((s) => ({
        id: s.article.id,
        title: s.article.title,
        slug: s.article.slug,
        summary: s.article.summary,
        status: s.article.status,
        createdAt: s.article.createdAt,
        updatedAt: s.article.updatedAt,
        author: s.article.author,
        savedAt: s.savedAt,
        isSaved: true,
      })),
      total,
      page,
      limit,
    };
  }
}

export const articleService = new ArticleService();

