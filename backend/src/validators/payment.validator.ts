import { z } from "zod";

export const payOnlineSelfSchema = z.object({
  invoiceId: z.string().cuid(),
});

export const vnpayCreateSchema = payOnlineSelfSchema;
