import { z } from "zod";

export const createPackageAnnouncementSchema = z.object({
  title: z.string().min(2).max(200),
  slug: z.string().min(2).max(120).optional(),
  summary: z.string().max(2000).optional(),
  body: z.string().max(50000).optional(),
  eventDate: z.string().optional().nullable(),
  trainerDisplayName: z.string().max(200).optional().nullable(),
  packageId: z.string().cuid().optional().nullable(),
  ctaLabel: z.string().max(120).optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
});

export const updatePackageAnnouncementSchema = createPackageAnnouncementSchema.partial();
