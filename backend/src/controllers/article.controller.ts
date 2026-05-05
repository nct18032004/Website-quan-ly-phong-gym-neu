import type { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { ApiResponse } from "../utils/ApiResponse";
import { AppError } from "../errors/AppError";
import type { ArticleStatus } from "@prisma/client";
import { asyncHandler } from "../utils/asyncHandler";
import { articleService } from "../services/article.service";

export const articleController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole!;
    const includeDrafts = req.query.includeDrafts === "true";
    const includeSaved = req.query.includeSaved === "true";

    const result = await articleService.list({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.q as string | undefined,
      topicId: req.query.topicId as string | undefined,
      includeDrafts,
      role,
      userId: req.userId,
    });

    if (includeSaved && role === "MEMBER") {
      const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
      if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");

      const saved = await prisma.memberArticleSave.findMany({
        where: {
          memberId: me.id,
          articleId: { in: result.items.map((x) => x.id) },
        },
        select: { articleId: true },
      });

      const savedSet = new Set(saved.map((s) => s.articleId));

      const itemsWithSaved = result.items.map((a) => ({
        ...a,
        isSaved: savedSet.has(a.id),
      }));

      res.json(
        ApiResponse.paginated(itemsWithSaved, {
          page: result.page,
          limit: result.limit,
          total: result.total,
        })
      );
      return;
    }

    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const a = await articleService.getById(req.params.id, req.userRole!);
    res.json(ApiResponse.success(a));
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const status = (req.body.status as ArticleStatus | undefined) ?? "DRAFT";
    const created = await articleService.create({
      authorId: req.userId!,
      title: String(req.body.title ?? "").trim(),
      slug: req.body.slug ? String(req.body.slug).trim() : undefined,
      summary: req.body.summary ? String(req.body.summary).trim() : undefined,
      content: String(req.body.content ?? ""),
      coverImageUrl: req.body.coverImageUrl != null ? String(req.body.coverImageUrl).trim() : undefined,
      topicId: req.body.topicId ?? undefined,
      status,
    });
    res.status(201).json(ApiResponse.success(created, "Đã tạo bài viết"));
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id;
    const updated = await articleService.update(id, {
      title: req.body.title != null ? String(req.body.title).trim() : undefined,
      slug: req.body.slug !== undefined ? (req.body.slug ? String(req.body.slug).trim() : null) : undefined,
      summary: req.body.summary !== undefined ? (req.body.summary ? String(req.body.summary).trim() : null) : undefined,
      content: req.body.content !== undefined ? String(req.body.content) : undefined,
      coverImageUrl:
        req.body.coverImageUrl !== undefined
          ? req.body.coverImageUrl
            ? String(req.body.coverImageUrl).trim()
            : null
          : undefined,
      topicId: req.body.topicId !== undefined ? req.body.topicId : undefined,
      status: req.body.status !== undefined ? (req.body.status as ArticleStatus) : undefined,
    });
    res.json(ApiResponse.success(updated, "Đã cập nhật bài viết"));
  }),

  publish: asyncHandler(async (req: Request, res: Response) => {
    const publish = req.body.publish === undefined ? true : Boolean(req.body.publish);
    const updated = await articleService.publish(req.params.id, publish);
    res.json(ApiResponse.success(updated, publish ? "Đã đăng bài viết" : "Đã đưa về nháp"));
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await articleService.remove(req.params.id);
    res.json(ApiResponse.success(null, "Đã xóa bài viết"));
  }),

  save: asyncHandler(async (req: Request, res: Response) => {
    const role = req.userRole!;
    if (role !== "MEMBER") throw new AppError(403, "Không đủ quyền", "FORBIDDEN");

    const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
    if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");

    const saved = await articleService.saveForMember(req.params.id, me.id);
    res.json(ApiResponse.success(saved, "Đã lưu bài viết"));
  }),

  unsave: asyncHandler(async (req: Request, res: Response) => {
    const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
    if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");
    await articleService.unsaveForMember(req.params.id, me.id);
    res.json(ApiResponse.success(null, "Đã bỏ lưu"));
  }),

  listSavedForMember: asyncHandler(async (req: Request, res: Response) => {
    const me = await prisma.member.findUnique({ where: { userId: req.userId! } });
    if (!me) throw new AppError(403, "Không tìm thấy hội viên của bạn", "FORBIDDEN");

    const result = await articleService.listSavedForMember({
      page: req.query.page,
      limit: req.query.limit,
      memberId: me.id,
    });

    res.json(
      ApiResponse.paginated(result.items, {
        page: result.page,
        limit: result.limit,
        total: result.total,
      })
    );
  }),
};

