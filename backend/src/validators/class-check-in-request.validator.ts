import { z } from "zod";

export const classCheckInRequestSchema = z.object({
  enrollmentId: z.string().min(1),
  memberNote: z.string().max(500).optional(),
});

export const classCheckInReviewSchema = z.object({
  approve: z.boolean(),
  note: z.string().max(500).optional(),
});
