import { NotificationType, UserRole } from "@prisma/client";
import { z } from "zod";

export const trainerBroadcastSchema = z.object({
  title: z.string().min(2).max(200),
  body: z.string().min(1).max(8000),
});

export const adminBroadcastSchema = z
  .object({
    scope: z.enum(["ALL", "ROLES", "USERS"]),
    roles: z.array(z.nativeEnum(UserRole)).optional(),
    userIds: z.array(z.string().min(1)).max(500).optional(),
    title: z.string().min(2).max(200),
    body: z.string().min(1).max(8000),
    type: z.nativeEnum(NotificationType),
  })
  .superRefine((data, ctx) => {
    if (data.scope === "ROLES") {
      if (!data.roles?.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Chọn ít nhất một vai trò",
          path: ["roles"],
        });
      }
    }
    if (data.scope === "USERS") {
      if (!data.userIds?.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Chọn ít nhất một người nhận",
          path: ["userIds"],
        });
      }
    }
  });

export type AdminBroadcastInput = z.infer<typeof adminBroadcastSchema>;
