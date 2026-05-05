import { z } from "zod";

export const createArticleTopicSchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(120).optional(),
  description: z.string().max(500).optional().nullable(),
  sortOrder: z.number().int().optional(),
});
