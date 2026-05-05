import { z } from "zod";

export const ptCheckInRequestSchema = z.object({
  bookingId: z.string().min(10),
});

export const ptCheckInReviewSchema = z.object({
  approve: z.boolean(),
  note: z.string().max(500).optional(),
});
