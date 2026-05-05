import { z } from "zod";

export const chatMessageSchema = z.object({
  message: z.string().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "model"]),
        text: z.string().max(8000),
      })
    )
    .max(20)
    .optional(),
});
