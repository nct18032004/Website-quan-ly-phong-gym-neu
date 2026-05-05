import { prisma } from "../config/prisma";
import { AppError } from "../errors/AppError";

function slugify(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export class ArticleTopicService {
  async list() {
    return prisma.articleTopic.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }

  async create(data: { name: string; slug?: string; description?: string | null; sortOrder?: number }) {
    const slug = (data.slug?.trim() || slugify(data.name)) + "-" + Date.now().toString(36);
    try {
      return await prisma.articleTopic.create({
        data: {
          name: data.name.trim(),
          slug,
          description: data.description ?? undefined,
          sortOrder: data.sortOrder ?? 0,
        },
      });
    } catch {
      throw new AppError(409, "Slug hoặc tên chủ đề trùng", "DUPLICATE");
    }
  }
}

export const articleTopicService = new ArticleTopicService();
