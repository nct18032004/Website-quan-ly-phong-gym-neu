import { z } from "zod";

export const trainerApprovalRequestSchema = z.object({
  trainerId: z.string().cuid(),
  memberNote: z.string().max(500).optional(),
});

export const trainerApprovalStaffCreateSchema = z.object({
  trainerId: z.string().cuid(),
  memberId: z.string().cuid(),
});

export const trainerApprovalReviewSchema = z.object({
  approve: z.boolean(),
});
