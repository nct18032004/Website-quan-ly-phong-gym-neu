import { z } from "zod";

export const staffCheckInSchema = z.object({
  memberId: z.string().min(1),
  note: z.string().max(255).optional(),
});

export const memberGymCheckInSchema = z.object({
  note: z.string().max(255).optional(),
});
