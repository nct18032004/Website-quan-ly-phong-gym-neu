import { z } from "zod";

export const createMySubscriptionSchema = z.object({
  packageId: z.string().cuid(),
  discountCode: z.string().max(40).optional(),
});
